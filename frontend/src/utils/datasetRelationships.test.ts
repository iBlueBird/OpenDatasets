import { describe, expect, it } from 'vitest';
import { getDatasetRelationships } from './datasetRelationships';

describe('curated dataset relationships', () => {
  it('returns explicit unknown as no claims', () => {
    expect(getDatasetRelationships('nonexistent-id')).toEqual([]);
  });

  it('keeps directional meaning on both related pages', () => {
    const forward = getDatasetRelationships('mimic-iv').find((route) => route.relatedId === 'mimic-iii');
    const reverse = getDatasetRelationships('mimic-iii').find((route) => route.relatedId === 'mimic-iv');
    expect(forward?.kind).toBe('version_of');
    expect(forward?.direction).toBe('outgoing');
    expect(reverse?.direction).toBe('incoming');
    expect(reverse?.evidence).toEqual(forward?.evidence);
    expect(reverse?.relatedSlug).toBe('mimic-iv');
  });

  it('treats a benchmark family relationship as symmetric', () => {
    expect(getDatasetRelationships('cifar-10').find((route) => route.relatedId === 'cifar-100')?.direction).toBe('symmetric');
    expect(getDatasetRelationships('cifar-100').find((route) => route.relatedId === 'cifar-10')?.direction).toBe('symmetric');
  });
});
