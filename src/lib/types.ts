export type Note = {
  id: number;
  text: string;
};

export type Cluster = {
  id: number;
  label: string;
  color: string;
  noteIds: number[];
};

export type Edge = {
  a: number;
  b: number;
  w: number;
};

export type Tension = {
  a: number;
  b: number;
  similarity: number;
  contradiction: number;
};

export type NodePosition = { x: number; y: number };

export type Analysis = {
  notes: Note[];
  /** L2-normalised embedding per note, same order as `notes`. */
  vectors: number[][];
  clusters: Cluster[];
  /** cluster id for each note index */
  noteCluster: number[];
  positions: NodePosition[];
  edges: Edge[];
  tensions: Tension[];
  /** Notes with no strong semantic neighbour: unresolved ideas. */
  loose: number[];
  /** Non-fatal problems, surfaced honestly in the UI. */
  warnings?: string[];
  stats: {
    notes: number;
    clusters: number;
    tensions: number;
    pairsChecked: number;
    ms: number;
  };
};

export type Progress = {
  stage: string;
  detail?: string;
  ratio?: number;
};
