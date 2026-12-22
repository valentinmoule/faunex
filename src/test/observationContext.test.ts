import { describe, expect, it } from 'vitest';
import { observationContextPrompt } from '../../supabase/functions/_shared/observation-context';

describe('observation context in species verification', () => {
  it('does not use a captive animal location as its natural range', () => {
    const prompt = observationContextPrompt('captive');
    expect(prompt).toContain('pas la répartition naturelle');
    expect(prompt).toContain('ne rejette pas une espèce uniquement');
    expect(prompt).toContain('Vérifie toujours les caractères diagnostiques');
  });
  it('keeps wild location secondary to visible diagnostics', () => {
    expect(observationContextPrompt('wild')).toContain('indice secondaire, jamais une preuve');
  });
  it.each([null, undefined, 'unexpected'])('does not assume historical observations were wild (%s)', value => {
    expect(observationContextPrompt(value)).toContain('ne déduis pas que l’animal vit à l’état sauvage');
  });
});