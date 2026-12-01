
const { calculateDays } = require("../../utils/leaveUtils");

describe("Test unitaire - calculateDays", () => {
  test("calcule correctement une période de trois jours", () => {
    expect(calculateDays("2026-10-10", "2026-10-12")).toBe(3);
  });

  test("compte une seule journée lorsque les dates sont identiques", () => {
    expect(calculateDays("2026-10-10", "2026-10-10")).toBe(1);
  });

  test("gère correctement le passage au mois suivant", () => {
    expect(calculateDays("2026-10-30", "2026-11-02")).toBe(4);
  });

  test("gère correctement le 29 février d'une année bissextile", () => {
    expect(calculateDays("2028-02-28", "2028-03-01")).toBe(3);
  });

});


const { isValidLeavePeriod } = require("../../utils/leaveUtils");

describe("Test unitaire - isValidLeavePeriod", () => {
  test("accepte une période valide", () => {
    expect(
      isValidLeavePeriod("2026-10-10", "2026-10-12")
    ).toBe(true);
  });

  test("accepte une seule journée", () => {
    expect(
      isValidLeavePeriod("2026-10-10", "2026-10-10")
    ).toBe(true);
  });

  test("refuse une date de fin antérieure au début", () => {
    expect(
      isValidLeavePeriod("2026-10-12", "2026-10-10")
    ).toBe(false);
  });

  test("refuse une date invalide", () => {
    expect(
      isValidLeavePeriod("date-invalide", "2026-10-12")
    ).toBe(false);
  });
});






