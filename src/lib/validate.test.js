import { describe, expect, it } from "vitest";
import { TABLES } from "./tables";
import { checkField, checkRow } from "./validate";

const rule = (table, col) => TABLES.find((t) => t.name === table).fields[col];

const badFields = [
  [3, "season", "year", 1949],
  [46, "season", "start_date", "1945-04-03"],
  [6, "circuit", "type", "Oval"],
  [7, "circuit", "length_per_lap", -3.2],
  [8, "circuit", "number_of_turns", 0],
  [9, "circuit", "lap_record", "0:0:00"],
  [49, "circuit", "length_per_lap", 999],
  [50, "circuit", "number_of_turns", 1000],
  [11, "team", "founded_year", 1850],
  [13, "driver", "last_name", null],
  [14, "driver", "car_number", 150],
  [53, "driver", "date_of_birth", "2025-01-01"],
  [17, "grand_prix", "round", 0],
  [18, "grand_prix", "laps", 0],
  [19, "grand_prix", "weather", "Snow"],
  [55, "grand_prix", "date", "1944-06-01"],
  [56, "grand_prix", "laps", 201],
  [57, "grand_prix", "round", 101],
  [24, "vehicle", "model_year", 1949],
  [25, "vehicle", "weight", -5],
  [59, "vehicle", "weight", 1050],
  [61, "employ", "start_date", "1944-01-01"],
  [36, "grand_prix_result", "status", "Crashed"],
  [37, "grand_prix_result", "points", -5],
  [38, "grand_prix_result", "laps_completed", -1],
  [39, "grand_prix_result", "grid_position", -1],
  [40, "grand_prix_result", "finish_position", 0],
  [41, "grand_prix_result", "fastest_lap", "0:0:00"],
  [42, "grand_prix_result", "total_time", "0:0:00"],
  [62, "grand_prix_result", "total_time", "4:31:05"],
  [64, "grand_prix_result", "grid_position", 41],
  [65, "grand_prix_result", "finish_position", 42],
  [66, "grand_prix_result", "points", 51],
];

const goodFields = [
  ["season", "year", 2021],
  ["circuit", "type", "Street"],
  ["circuit", "lap_record", "0:01:15.5"],
  ["driver", "date_of_birth", "01/01/1990"],
  ["vehicle", "weight", 798],
  ["grand_prix_result", "total_time", "1:32:10"],
  ["grand_prix_result", "status", "Shared"],
];

describe("form rejects the same bad values as the SQL tests", () => {
  it.each(badFields)("#%i %s.%s = %s", (_, table, col, value) => {
    expect(checkField(rule(table, col), value)).not.toBeNull();
  });
});

describe("form accepts good values", () => {
  it.each(goodFields)("%s.%s = %s", (table, col, value) => {
    expect(checkField(rule(table, col), value)).toBeNull();
  });
});

describe("row checks", () => {
  it("#2 season ends before it starts", () => {
    expect(
      checkRow("season", {
        year: 2099,
        start_date: "2099-10-01",
        end_date: "2099-03-01",
      }),
    ).toHaveProperty("end_date");
  });

  it("#28 contract ends before it starts", () => {
    expect(
      checkRow("employ", { start_date: "2021-06-01", end_date: "2020-01-01" }),
    ).toHaveProperty("end_date");
  });

  it("#47 season dates are outside the season year", () => {
    expect(
      checkRow("season", {
        year: 1955,
        start_date: "1956-01-01",
        end_date: "1956-02-02",
      }),
    ).toHaveProperty("start_date");
  });

  it("a valid season passes", () => {
    expect(
      checkRow("season", {
        year: 2021,
        start_date: "2021-03-28",
        end_date: "2021-12-12",
      }),
    ).toEqual({});
  });
});
