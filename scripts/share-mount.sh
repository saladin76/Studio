#!/bin/bash
# D284: يعيد توصيل مجلد جهاز الرندر (bal-share) كل دقيقة (مهمة launchd com.bal.share-mount؛ التثبيت: npx bal share-mount install).
#
#   - موصول ويرد خلال ١٠ ث: لا شيء.
#   - موصول لكنه لا يرد (معلّق، كما حدث ١ ديسمبر فعلِق الاستوديو و lsof و ls): فك التوصيل بالقوة ثم إعادة التوصيل.
#   - غير موصول: إن كان الويندوز ظاهرًا على الشبكة وكلمة السر محفوظة في Keychain يوصله بلا نافذة.
#
# لا ينتظر أي أمر بلا حد: كل أمر بمهلة، والعملية العالقة في النواة تُترك ولا يُنتظر خروجها. السجل بالعربية،
# ويُكتب السطر حين تتغير الحالة وحدها (لا ١٤٤٠ سطرًا في اليوم والويندوز مطفأ).
# كلمة السر من Keychain (حفظها Finder عند أول توصيل)؛ لا كلمة سر هنا.

SHARE="${BAL_SHARE_MOUNT_POINT:-/Volumes/bal-share}"
HOST="${BAL_SHARE_HOST:-192.168.1.129}"
SMB_USER="${BAL_SHARE_USER:-balshare}"
SMB_PATH="${BAL_SHARE_PATH:-bal-share}"
LOG="${BAL_SHARE_MOUNT_LOG:-$HOME/Library/Logs/bal-share-mount.log}"
STATE="${LOG}.state"
PROBE_SECS="${BAL_SHARE_PROBE_SECS:-20}"
# ٢ ديسمبر: لا يُفك التوصيل إلا بعد هذا العدد من الفحوص المعلّقة المتتالية (كل دقيقة)؛ الويندوز وهو يكتب ملفات كبيرة يتأخر
# ردّه ثواني، وكل فك ثم توصيل كان يطلب كلمة السر (٢٤ مرة يوم ٢ ديسمبر)
HUNG_LIMIT="${BAL_SHARE_HUNG_LIMIT:-3}"
HUNGS="${LOG}.hungs"
# الأوامر (تُبدَّل في الاختبار وحده)
MOUNT_CMD="${BAL_SM_MOUNT:-/sbin/mount}"
LS_CMD="${BAL_SM_LS:-/bin/ls}"
PING_CMD="${BAL_SM_PING:-/sbin/ping}"
SECURITY_CMD="${BAL_SM_SECURITY:-/usr/bin/security}"
OSASCRIPT_CMD="${BAL_SM_OSASCRIPT:-/usr/bin/osascript}"
DISKUTIL_CMD="${BAL_SM_DISKUTIL:-/usr/sbin/diskutil}"
UMOUNT_CMD="${BAL_SM_UMOUNT:-/sbin/umount}"

mkdir -p "$(dirname "$LOG")" 2>/dev/null

log() { printf '%s %s\n' "$(date '+%F %T')" "$1" >> "$LOG"; }
# يُكتب إن تغيّرت الحالة عن آخر سطر (المفتاح الأول) وحده
log_state() {
  local key="$1" msg="$2" last=""
  [ -f "$STATE" ] && last="$(cat "$STATE" 2>/dev/null)"
  if [ "$key" != "$last" ]; then log "$msg"; printf '%s' "$key" > "$STATE"; fi
}

# run_limited <ثوانٍ> <أمر…>: يعيد رمز الأمر، أو 124 إن تجاوز المهلة (يُقتل ويُترك بلا انتظار)
run_limited() {
  local secs="$1"; shift
  "$@" >/dev/null 2>&1 &
  local pid=$! ticks=0 limit=$(( secs * 10 ))
  while kill -0 "$pid" 2>/dev/null; do
    if [ "$ticks" -ge "$limit" ]; then
      kill -9 "$pid" 2>/dev/null
      disown "$pid" 2>/dev/null
      return 124
    fi
    sleep 0.1
    ticks=$(( ticks + 1 ))
  done
  wait "$pid" 2>/dev/null
  return $?
}

is_mounted() { run_limited 5 /bin/sh -c "\"$MOUNT_CMD\" | grep -q \" on $SHARE \""; }
responds() { run_limited "$PROBE_SECS" "$LS_CMD" "$SHARE"; }

if is_mounted; then
  responds; rc=$?
  if [ "$rc" -eq 0 ]; then
    rm -f "$HUNGS"
    log_state ok "المجلد المشترك موصول ويرد."
    exit 0
  fi
  # ١ ديسمبر: تحت launchd قد يفشل ls فورًا (إذن «ملفات على وحدة شبكة» أو خطأ عابر) والمجلد سليم؛ ففكّه كل دقيقة كان يقطع
  # المجلد السليم. المعلّق وحده هو ما تجاوز المهلة (124)؛ وغيره يُسجَّل ولا يُفك التوصيل.
  if [ "$rc" -ne 124 ]; then
    log_state "err$rc" "المجلد المشترك موصول، والقراءة منه فشلت فورًا (رمز $rc) لا بتجاوز المهلة؛ لا يُفك التوصيل."
    exit 0
  fi
  n=$(( $(cat "$HUNGS" 2>/dev/null || echo 0) + 1 ))
  printf '%s' "$n" > "$HUNGS"
  if [ "$n" -lt "$HUNG_LIMIT" ]; then
    log "المجلد المشترك لا يرد خلال ${PROBE_SECS} ث (المرة $n من $HUNG_LIMIT)؛ لا يُفك التوصيل بعد."
    exit 0
  fi
  rm -f "$HUNGS"
  log "المجلد المشترك موصول لكنه لا يرد خلال ${PROBE_SECS} ث (معلّق) $HUNG_LIMIT مرات متتالية؛ يُفك التوصيل بالقوة ثم يُعاد."
  run_limited 20 "$DISKUTIL_CMD" unmount force "$SHARE"
  if is_mounted; then run_limited 20 "$UMOUNT_CMD" -f "$SHARE"; fi
  if is_mounted; then
    log "تعذّر فك التوصيل المعلّق؛ تُعاد المحاولة بعد دقيقة."
    printf '%s' hung > "$STATE"
    exit 0
  fi
  log "فُك التوصيل المعلّق."
  printf '%s' unmounted > "$STATE"
fi

# الجهاز غير ظاهر على الشبكة: لا محاولة (لا نافذة على الشاشة)
if ! run_limited 4 "$PING_CMD" -c 1 -t 2 "$HOST"; then
  log_state offline "الويندوز غير ظاهر على الشبكة؛ تُعاد المحاولة كل دقيقة."
  exit 0
fi
# بلا كلمة سر محفوظة في Keychain لا محاولة (حتى لا تظهر نافذة كلمة السر كل دقيقة)
if ! run_limited 5 "$SECURITY_CMD" find-internet-password -s "$HOST" -a "$SMB_USER"; then
  log_state nokey "كلمة السر غير محفوظة في Keychain؛ صِل المجلد مرة من Finder مع «Remember this password»."
  exit 0
fi
run_limited 30 "$OSASCRIPT_CMD" -e 'try' -e "mount volume \"smb://${SMB_USER}@${HOST}/${SMB_PATH}\"" -e 'end try'
if is_mounted && responds; then
  log "أُعيد التوصيل."
  printf '%s' ok > "$STATE"
else
  log_state failed "تعذّر التوصيل؛ تُعاد المحاولة بعد دقيقة."
fi
exit 0
