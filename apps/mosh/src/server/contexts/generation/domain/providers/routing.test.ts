import { describe, expect, it } from 'vitest';
import { orderProviders, routeProviders } from './routing';
describe('routeProviders', () => {
  it('keeps the listed order when nothing is saved', () => {
    expect(routeProviders(['poyo', 'kie'], [])).toEqual(['poyo', 'kie']);
  });
  it('orders by saved priority, lowest first', () => {
    const routing = [
      { provider: 'poyo', enabled: true, priority: 2 },
      { provider: 'kie', enabled: true, priority: 1 },
    ] as const;
    expect(routeProviders(['poyo', 'kie'], routing)).toEqual(['kie', 'poyo']);
  });
  it('drops a switched-off provider', () => {
    expect(routeProviders(['poyo', 'kie'], [{ provider: 'poyo', enabled: false, priority: 0 }])).toEqual(['kie']);
  });
  it('puts a provider with no saved setting after every saved one', () => {
    const routing = [{ provider: 'kie', enabled: true, priority: 5 }] as const;
    expect(routeProviders(['replicate', 'poyo', 'kie'], routing)).toEqual(['kie', 'replicate', 'poyo']);
  });
});
describe('orderProviders', () => {
  it('keeps switched-off providers in place, numbering priorities from zero', () => {
    const routing = [
      { provider: 'kie', enabled: false, priority: 7 },
      { provider: 'poyo', enabled: true, priority: 9 },
    ] as const;
    expect(orderProviders(['poyo', 'kie', 'replicate'], routing)).toEqual([
      { provider: 'kie', enabled: false, priority: 0 },
      { provider: 'poyo', enabled: true, priority: 1 },
      { provider: 'replicate', enabled: true, priority: 2 },
    ]);
  });
});
