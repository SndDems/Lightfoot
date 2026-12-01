import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mockApi, type Routes, sentBodies } from "@/test/api";
import { AuthForm } from "./AuthForm";
import { AuthProvider } from "./AuthProvider";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const ANA = { id: 7, email: "ana@example.com", first_name: "Ana" };
const signedOut: Routes = { "GET auth/me": () => ({ json: { user: null } }) };

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function signIn(next?: string) {
  render(
    <AuthProvider>
      <AuthForm mode="login" next={next} />
    </AuthProvider>,
  );
  fill("Email", "ana@example.com");
  fill("Password", "pw-12345-long");
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
}

beforeEach(() => {
  router.push.mockReset();
  router.refresh.mockReset();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("AuthForm", () => {
  it("signs in and returns to the page that asked", async () => {
    const fetchMock = mockApi({ ...signedOut, "POST auth/login": () => ({ json: { user: ANA } }) });
    signIn("/stays/maison-de-la-baie?from=paris");

    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/stays/maison-de-la-baie?from=paris"));
    expect(router.refresh).toHaveBeenCalled();
    expect(sentBodies(fetchMock, "POST", "auth/login")).toEqual([{ email: "ana@example.com", password: "pw-12345-long" }]);
  });

  it.each(["https://evil.example/", "//evil.example/", "javascript:alert(1)"])(
    "never redirects off the site after signing in (next=%s)",
    async (next) => {
      mockApi({ ...signedOut, "POST auth/login": () => ({ json: { user: ANA } }) });
      signIn(next);
      await waitFor(() => expect(router.push).toHaveBeenCalledWith("/trips"));
    },
  );

  it("shows the API's message when the password is wrong", async () => {
    mockApi({
      ...signedOut,
      "POST auth/login": () => ({ status: 400, json: { detail: "That email and password don't match an account." } }),
    });
    signIn();

    expect((await screen.findByRole("alert")).textContent).toBe("That email and password don't match an account.");
    expect(screen.getByRole("button", { name: "Sign in" }).hasAttribute("disabled")).toBe(false);
    expect(router.push).not.toHaveBeenCalled();
  });

  it("puts sign-up errors next to the fields they concern", async () => {
    mockApi({
      ...signedOut,
      "POST auth/register": () => ({
        status: 400,
        json: { email: ["An account with this email already exists."], password: ["This password is too common."] },
      }),
    });
    render(
      <AuthProvider>
        <AuthForm mode="register" />
      </AuthProvider>,
    );
    fill("First name", "Ana");
    fill("Email", "ana@example.com");
    fill("Password", "password");
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    const passwordError = await screen.findByText("This password is too common.");
    expect(passwordError.id).toBe(screen.getByLabelText("Password").getAttribute("aria-describedby"));
    expect(screen.getByText("An account with this email already exists.").id).toBe("email-error");
  });
});
