import manifest from '../data/datasetRelationships.json';

export type RelationshipKind = 'version_of' | 'subset_of' | 'extension_of' | 'benchmark_family';
export interface DatasetRelationshipView {
  relatedId: string;
  relatedSlug: string;
  relatedName: string;
  kind: RelationshipKind;
  direction: 'outgoing' | 'incoming' | 'symmetric';
  description: string;
  evidence: ReadonlyArray<{title: string; url: string}>;
}

/** Curated evidence only; an empty result means the relationship is unknown. */
export function getDatasetRelationships(datasetId: string): DatasetRelationshipView[] {
  return manifest.relationships.flatMap((edge): DatasetRelationshipView[] => {
    const outgoing = edge.source_id === datasetId;
    if (!outgoing && edge.target_id !== datasetId) return [];
    return [{
      relatedId: outgoing ? edge.target_id : edge.source_id,
      relatedSlug: outgoing ? edge.target_slug : edge.source_slug,
      relatedName: outgoing ? edge.target_name : edge.source_name,
      kind: edge.kind as RelationshipKind,
      direction: edge.kind === 'benchmark_family' ? 'symmetric' : outgoing ? 'outgoing' : 'incoming',
      description: edge.description,
      evidence: edge.evidence,
    }];
  });
}
