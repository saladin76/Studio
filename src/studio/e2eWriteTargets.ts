/**
 * P0: كل وجهة كتابة يصل إليها الاستوديو في رحلة الاختبار، محسوبةً بالدوالّ نفسها التي تكتب (لا بمتغيرات البيئة وحدها):
 * ما يُشتق من HOME (~/Desktop/للمراجعة بفروعه، ~/balislam-backup بفروعه، أداة النطق)، والمجلد المشترك ونسخة السجل
 * وطابور الويندوز فيه، والقنوات وأرشيفها، ووسائط الرندر وكاش الحزم وأماكن الرندر، وDrive والمعاينات، و.env وإذن الرندر
 * وسجل الأخطاء. يُحمَّل في تشغيل الاختبار وحده (BAL_E2E=1)، والفحص في src/studio/e2eIsolation.ts.
 *
 * القراءة من خارج العزل ليست كتابة ولا تُفحص هنا: إعدادات القنوات من المستودع (تُنسخ إلى العزل)، وملفات الاختبار الثابتة،
 * وكود المستودع، ومتصفح Remotion في node_modules. ومجلد النظام المؤقت (os.tmpdir) للملفات المؤقتة لكل عملية (mkdtemp تُحذف
 * بعدها)، لا بيانات إنتاج؛ والمشترك منه بين العمليات (أماكن الرندر) داخل العزل.
 */
import os from "node:os";
import path from "node:path";
import { envFile } from "../settings/env";
import { permitFile } from "../render/macRenderPermit";
import { errorsFileFor } from "./errorLog";
import { defaultRenderMediaRoot } from "../plan/renderStage";
import { bundleCacheRoot } from "../render/bundle";
import { renderSlotsDir } from "../render/pool";
import { studioSharePath } from "./sceneToWorker";
import { queuePaths } from "../render/worker/protocol";
import { ledgerBackupDir } from "./ledgerBackup";
import { drivePublishRoot } from "../package/driveHandoff";
import { driveMirrorRoot } from "../render/episodePreviews";
import { storyboardsRoot } from "./storyboards";
import { defaultEditorBatchDir } from "./scriptPipelineStore";
import { pronDir } from "../voice/pronunciationRequestFile";
import { trashRoot } from "./episodeTrash";
import { legacyArchiveDir, legacyBackupRoot } from "./legacyMigration";
import { toolDir } from "../voice/pronunciation/whisperTool";
import { channelsDir } from "../channel/index";
import { projectRoot } from "../config/paths";

export type WriteTarget = readonly [name: string, path: string | null | undefined];

/** @param extra وجهات يعرفها الخادم وحده (طابور الرندر في app/server/jobQueue.ts، نسخ التحديث في app/server/safeUpdate.ts) */
export const e2eWriteTargets = (extra: Record<string, string | null | undefined> = {}): WriteTarget[] => {
  const home = os.homedir();
  const share = studioSharePath();
  const q = queuePaths(share);
  const channels = channelsDir();
  return [
    ["HOME", home],
    ["~/Desktop/للمراجعة", path.join(home, "Desktop", "للمراجعة")],
    ["الستوري بورد (~/Desktop/للمراجعة/ستوري-بورد)", storyboardsRoot()],
    ["دفعات المحرر (~/Desktop/للمراجعة/محرر-المحتوى)", defaultEditorBatchDir()],
    ["طلبات النطق", pronDir()],
    ["~/balislam-backup", path.join(home, "balislam-backup")],
    ["المحذوفات", trashRoot()],
    ["نسخة ترحيل السجلات", legacyBackupRoot()],
    ["أرشيف السجلات القديمة", legacyArchiveDir(channels)],
    ["أداة فحص النطق", toolDir()],
    ["المجلد المشترك", share],
    ["نسخة السجل اليومية", ledgerBackupDir(share)],
    ...Object.entries(q).map(([k, p]) => [`طابور الويندوز (${k})`, p] as const),
    ["القنوات", channels],
    ["وسائط الرندر", defaultRenderMediaRoot()],
    ["كاش حزم الرندر", bundleCacheRoot()],
    ["أماكن الرندر", renderSlotsDir()],
    ["Drive للنشر", drivePublishRoot().root],
    ["Drive للمعاينات", driveMirrorRoot()],
    [".env ومفتاح الجهاز", envFile()],
    ["إذن الرندر على الماك", permitFile()],
    ["سجل الأخطاء", errorsFileFor(projectRoot)],
    ...Object.entries(extra),
  ];
};
