
const {
  getDistanceFromLatLonInKm,
} = require("../../controllers/pointageController");

describe("Test unitaire - distance GPS", () => {
  test("retourne zéro pour deux coordonnées identiques", () => {
    const distance = getDistanceFromLatLonInKm(
      48.8566, 2.3522,
      48.8566, 2.3522
    );

    expect(distance).toBeCloseTo(0, 5);
  });

  test("retourne une distance positive pour deux positions différentes", () => {
    const distance = getDistanceFromLatLonInKm(
      48.8566, 2.3522,
      48.8666, 2.3622
    );

    expect(distance).toBeGreaterThan(0);
  });

  test("calcule une distance approximative entre Paris et Londres", () => {
    const distance = getDistanceFromLatLonInKm(
      48.8566, 2.3522,
      51.5072, -0.1276
    );

    expect(distance).toBeGreaterThan(330);
    expect(distance).toBeLessThan(360);
  });

  test("donne le même résultat dans les deux sens", () => {
    const distance1 = getDistanceFromLatLonInKm(
      48.8566, 2.3522,
      51.5072, -0.1276
    );

    const distance2 = getDistanceFromLatLonInKm(
      51.5072, -0.1276,
      48.8566, 2.3522
    );

    expect(distance1).toBeCloseTo(distance2, 5);
  });
});
