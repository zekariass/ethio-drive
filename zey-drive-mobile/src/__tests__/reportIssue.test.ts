/** "Report a problem": with a server session it goes as that account, otherwise anonymously. */
import axios from "axios";
import { apiClient } from "@/api/client";
import { reportIssue } from "@/api/issues";

jest.mock("@/api/client");
jest.mock("@/config", () => ({ ENV: { API_BASE_URL: "http://api.test" } }));

const signedIn = apiClient.post as jest.MockedFunction<typeof apiClient.post>;
const anonymous = jest.spyOn(axios, "post");
const reply = (id: number) => ({ data: { data: { id } } });
const report = { category: "OTHER" as const, description: "x" };

beforeEach(() => jest.clearAllMocks());

it("sends with the account when there is a server session", async () => {
  signedIn.mockResolvedValueOnce(reply(5));
  await expect(reportIssue(report, true)).resolves.toBe(5);
  expect(signedIn).toHaveBeenCalledWith("/v1/issues", { ...report, source: "APP" });
  expect(anonymous).not.toHaveBeenCalled();
});

it("sends without an account when there is none", async () => {
  anonymous.mockResolvedValueOnce(reply(6));
  await expect(reportIssue(report, false)).resolves.toBe(6);
  expect(signedIn).not.toHaveBeenCalled();
  expect(anonymous).toHaveBeenCalledWith("http://api.test/v1/issues", { ...report, source: "APP" }, { timeout: 15000 });
});

it("falls back to anonymous when the session is refused, not on other errors", async () => {
  signedIn.mockRejectedValueOnce({ response: { status: 401 } });
  anonymous.mockResolvedValueOnce(reply(7));
  await expect(reportIssue(report, true)).resolves.toBe(7);

  signedIn.mockRejectedValueOnce({ response: { status: 429 } });
  await expect(reportIssue(report, true)).rejects.toEqual({ response: { status: 429 } });
  expect(anonymous).toHaveBeenCalledTimes(1);
});
