/**
 * D276 (مقترح): لوحات «نهايات القنوات» (ستوري بورد D228) — صورة ثابتة لكل نموذج، تُرندر على جهاز الرندر (مهمة stills)
 * وحده. لا تُسجَّل في الكتالوج ولا في قوالب الخطة، ولا يصل إليها رندر حلقة أو شورت.
 */
import React from "react";
import { useBrandFonts } from "../useBrandFonts";
import { END_BOARDS, endElementSize, type EndChannel, type EndElement, type EndVariant } from "./boards";
import { BalislamEnding } from "./Balislam";
import { DafatirEnding } from "./Dafatir";
import { ZubdatEnding } from "./Zubdat";

export type EndingsBoardProps = { channel: EndChannel; element: EndElement; variant: EndVariant };

export const EndingsBoard: React.FC<EndingsBoardProps> = ({ channel, element, variant }) => {
  useBrandFonts();
  const C = channel === "balislam" ? BalislamEnding : channel === "dafatir-alzaman" ? DafatirEnding : ZubdatEnding;
  return <C element={element} variant={variant} />;
};

export const END_STILLS = END_BOARDS.map((b) => ({
  id: b.composition,
  size: endElementSize(b.element),
  props: { channel: b.channel, element: b.element, variant: b.variant } as EndingsBoardProps,
}));
