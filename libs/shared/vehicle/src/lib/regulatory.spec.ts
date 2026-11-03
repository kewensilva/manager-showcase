import { classifyVehicle } from './regulatory';

describe('classifyVehicle (Resolução CONTRAN 996/2023)', () => {
  const scooter = {
    motorPowerW: 500,
    topSpeedKmh: 25,
    widthCm: 55,
    wheelbaseCm: 100,
  };

  it('pede potência e velocidade antes de tudo', () => {
    expect(classifyVehicle({})).toEqual({
      class: null,
      missing: ['motorPowerW', 'topSpeedKmh'],
    });
  });

  it('bicicleta elétrica: pedal assistido, sem acelerador, até 1000 W e 32 km/h', () => {
    const bike = {
      motorPowerW: 1000,
      topSpeedKmh: 32,
      pedalAssist: true,
      hasThrottle: false,
    };
    expect(classifyVehicle(bike).class).toBe('EBIKE');
    // Com acelerador deixa de ser bicicleta elétrica (art. 2º, III, c).
    expect(classifyVehicle({ ...bike, hasThrottle: true }).class).toBeNull();
    expect(
      classifyVehicle({
        ...bike,
        hasThrottle: true,
        widthCm: 60,
        wheelbaseCm: 110,
      }).class,
    ).toBe('SELF_PROPELLED');
  });

  it('pedal assistido sem informar o acelerador: pergunta antes de decidir', () => {
    const result = classifyVehicle({ ...scooter, pedalAssist: true });
    expect(result).toEqual({ class: null, missing: ['hasThrottle'] });
  });

  it('autopropelido nos limites exatos e fora deles', () => {
    expect(classifyVehicle(scooter).class).toBe('SELF_PROPELLED');
    expect(
      classifyVehicle({ ...scooter, widthCm: 70, wheelbaseCm: 130 }).class,
    ).toBe('SELF_PROPELLED');
    expect(classifyVehicle({ ...scooter, widthCm: 71 }).class).toBe('MOPED');
    expect(classifyVehicle({ ...scooter, wheelbaseCm: 131 }).class).toBe(
      'MOPED',
    );
    expect(classifyVehicle({ ...scooter, topSpeedKmh: 33 }).class).toBe(
      'MOPED',
    );
    expect(classifyVehicle({ ...scooter, motorPowerW: 1001 }).class).toBe(
      'MOPED',
    );
  });

  it('autopropelido sem medidas: pede largura e entre-eixos', () => {
    expect(classifyVehicle({ motorPowerW: 350, topSpeedKmh: 25 })).toEqual({
      class: null,
      missing: ['widthCm', 'wheelbaseCm'],
    });
  });

  it('monociclo autoequilibrado pode ter até 4000 W (§ 2º)', () => {
    const unicycle = {
      ...scooter,
      motorPowerW: 3000,
      wheels: 1,
      selfBalancing: true,
    };
    expect(classifyVehicle(unicycle).class).toBe('SELF_PROPELLED');
    expect(
      classifyVehicle({ ...unicycle, selfBalancing: false }).class,
    ).not.toBe('SELF_PROPELLED');
  });

  it('ciclomotor: até 4 kW e 50 km/h; acima disso, motocicleta', () => {
    const moped = {
      motorPowerW: 3000,
      topSpeedKmh: 50,
      widthCm: 75,
      wheelbaseCm: 135,
    };
    expect(classifyVehicle(moped).class).toBe('MOPED');
    expect(classifyVehicle({ ...moped, motorPowerW: 4000 }).class).toBe(
      'MOPED',
    );
    expect(classifyVehicle({ ...moped, motorPowerW: 4001 }).class).toBe(
      'MOTORCYCLE',
    );
    expect(classifyVehicle({ ...moped, topSpeedKmh: 51 }).class).toBe(
      'MOTORCYCLE',
    );
    // Ciclomotor tem 2 ou 3 rodas (art. 2º, IV).
    expect(classifyVehicle({ ...moped, wheels: 4 }).class).toBe('MOTORCYCLE');
  });

  it('moto rápida não precisa de medidas para ser classificada', () => {
    expect(classifyVehicle({ motorPowerW: 8000, topSpeedKmh: 110 }).class).toBe(
      'MOTORCYCLE',
    );
  });
});
