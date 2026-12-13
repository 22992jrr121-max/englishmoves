import { fireEvent, render, screen, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DailyPractice } from "@/components/DailyPractice";
import type { ObjectivePracticeItem } from "@/lib/daily-practice";

vi.mock("@/components/TutorReview", () => ({ TutorReview: () => null }));
vi.mock("@/components/audio", () => ({ DictateButton: () => null }));
afterEach(cleanup);
const base = { id: "test", prompt_es: "Completa", prompt_en: "Complete", model_answer_en: "move", explanation_es: "Verbo base", counts_toward_70_percent: true, bonus_reinforcement: false };

describe("Cotidiano scored practice", () => {
  it("records a wrong typed first attempt once and returns its failed index", () => {
    const item: ObjectivePracticeItem = { ...base, type: "fill_blank", accepted_answers: ["move"] };
    const onAnswer = vi.fn(); const onDone = vi.fn();
    render(<DailyPractice items={[item]} onAnswer={onAnswer} onDone={onDone} />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "moving" } });
    fireEvent.click(screen.getByRole("button", { name: "Comprobar" }));
    expect(onAnswer).toHaveBeenCalledExactlyOnceWith(item, "moving", false);
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    expect(onDone).toHaveBeenCalledWith(0, 1, [0]);
  });
  it("grades the tapped chunk indices, not their original display order", () => {
    const item: ObjectivePracticeItem = { ...base, type: "sentence_ordering", chunks: ["my shift", "Could I move"], correct_order: [1, 0], model_answer_en: "Could I move my shift" };
    const onAnswer = vi.fn(); const onDone = vi.fn();
    render(<DailyPractice items={[item]} onAnswer={onAnswer} onDone={onDone} />);
    fireEvent.click(screen.getByRole("button", { name: "Could I move" }));
    fireEvent.click(screen.getByRole("button", { name: "my shift" }));
    fireEvent.click(screen.getByRole("button", { name: "Comprobar" }));
    expect(onAnswer).toHaveBeenCalledWith(item, "Could I move my shift", true);
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    expect(onDone).toHaveBeenCalledWith(1, 1, []);
  });
});