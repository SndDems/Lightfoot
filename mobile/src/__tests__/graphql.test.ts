import { graphql } from "../api/graphql";

const fetchMock = jest.fn();
global.fetch = fetchMock;

const reply = (body: unknown, status = 200) => ({ ok: status < 400, status, json: async () => body });

beforeEach(() => fetchMock.mockReset());

describe("graphql()", () => {
  it("posts the query and variables to the API and returns the data", async () => {
    fetchMock.mockResolvedValue(reply({ data: { impact: { stays: 16 } } }));

    await expect(graphql("query Impact { impact { stays } }", { a: 1 })).resolves.toEqual({ impact: { stays: 16 } });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://127.0.0.1:8000/api/graphql");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({ query: "query Impact { impact { stays } }", variables: { a: 1 } });
  });

  it("turns every kind of failure into a message a traveller can read", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Network request failed"));
    await expect(graphql("{ x }")).rejects.toThrow(
      "Couldn't reach Lightfoot at http://127.0.0.1:8000. Check your connection and try again.",
    );

    fetchMock.mockResolvedValueOnce(reply(null, 502));
    await expect(graphql("{ x }")).rejects.toThrow("Lightfoot answered 502. Please try again.");

    fetchMock.mockResolvedValueOnce(reply({ errors: [{ message: "Choose one of: time, carbon, price, eco." }] }));
    await expect(graphql("{ x }")).rejects.toThrow("Choose one of: time, carbon, price, eco.");

    fetchMock.mockResolvedValueOnce(reply({ data: null }));
    await expect(graphql("{ x }")).rejects.toThrow("Lightfoot sent an empty answer. Please try again.");
  });
});
