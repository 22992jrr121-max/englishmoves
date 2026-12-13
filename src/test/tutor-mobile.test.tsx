import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
const { ask } = vi.hoisted(() => ({ ask: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({ useRouterState: () => "/course/B2-01" }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => ask }));
vi.mock("@/lib/ai.functions", () => ({ askTutor: {} }));
vi.mock("@/components/NotesFab", () => ({ SaveNoteButton: () => null }));
import { TutorFab } from "@/components/TutorFab";

afterEach(() => { cleanup(); vi.clearAllMocks(); });
function mount() {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  render(<QueryClientProvider client={client}><TutorFab block="general" /></QueryClientProvider>);
  fireEvent.click(screen.getByRole("button", { name: "Abrir el tutor de dudas" }));
}
describe("Mobile tutor dismissal", () => {
  it("can close after receiving a long answer and return to the exercise", async () => {
    ask.mockResolvedValue({ answer: "Career significa trayectoria profesional. ".repeat(80) });
    mount();
    fireEvent.change(screen.getByPlaceholderText("Escribe tu duda…"), { target: { value: "¿Qué significa career?" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar duda" }));
    await waitFor(() => expect(screen.getByRole("log").textContent).toContain("trayectoria profesional"));
    expect(ask).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Cerrar tutor de dudas" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Abrir el tutor de dudas" })).toHaveFocus());
  });
  it("can close while waiting for an answer", async () => {
    let answer: ((value: { answer: string }) => void) | undefined;
    ask.mockImplementation(() => new Promise((resolve) => { answer = resolve; }));
    mount();
    fireEvent.change(screen.getByPlaceholderText("Escribe tu duda…"), { target: { value: "¿Qué significa career?" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar duda" }));
    await waitFor(() => expect(ask).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole("button", { name: "Cerrar tutor de dudas" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await act(async () => { answer?.({ answer: "Trayectoria profesional." }); });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
