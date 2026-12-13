import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WorkPractice } from "@/components/WorkPractice";
import type { DailyPracticeItem } from "@/lib/daily-practice";

vi.mock("@/components/work", () => ({ OpenTask: () => null }));
vi.mock("@/components/TutorReview", () => ({ TutorReview: () => null }));
vi.mock("@/components/audio", () => ({ DictateButton: () => null }));
afterEach(cleanup);
const items: DailyPracticeItem[] = [1, 2].map((n) => ({ id: `P${n}`, type: "fill_blank", prompt_es: "Completa", prompt_en: "", accepted_answers: ["internal"], sentence: "I work in __ audit.", model_answer_en: "I work in internal audit.", explanation_es: "", counts_toward_70_percent: true, bonus_reinforcement: false }));

describe("Trabajo practice recovery", () => {
  it("retries only failed saved questions and keeps the original answer", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<WorkPractice items={items} attempts={{ P1: { first: "internal", ok: true }, P2: { first: "external", ok: false } }} onSave={onSave} onNext={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Reforzar las preguntas pendientes" }));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "internal" } });
    fireEvent.click(screen.getByRole("button", { name: /^Comprobar$/ }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith(items[1], { first: "external", second: "internal", ok: true }, false));
    expect(onSave).not.toHaveBeenCalledWith(items[0], expect.anything(), expect.anything());
  });
});