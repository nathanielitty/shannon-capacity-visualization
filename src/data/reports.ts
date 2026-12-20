// Decimals are lower endpoints from the linked certificates. Keep them
// as strings so rendering never rounds a strict lower bound upwards.
type Report = { lower: string; author: string; url: string; power?: number; status?: string }

export const reports: Partial<Record<number, Report>> = {
  7: {
    lower: '3.25885212713563806',
    author: 'R. Pulikkoonattu',
    status: 'Provisional',
    url: 'https://github.com/geekymode/shannon_capacity_graph_c7/tree/0130e2b3ffc56d275a3d6244309160a52921224b/matching-lift-9a',
  },
  11: {
    lower: '5.295569594446965',
    author: 'S. Arif',
    power: 213,
    status: 'Pending review',
    url: 'https://github.com/SudaisArif/shannon-capacity-c11/tree/a67cbcb2578e1604044e673009e693b2fd4ce3f7',
  },
  13: {
    lower: '6.302945035465874',
    author: 'M. Ahmed',
    power: 540,
    url: 'https://github.com/mustafa-sec/shannon-capacity-c11-c13/blob/0a5b310b3c4cd77e5e910a1bcea7d886763f84ae/data/c13_d540_witness.json',
  },
  15: {
    lower: '7.301635537805812',
    author: 'M. Ahmed',
    power: 3424,
    url: 'https://github.com/mustafa-sec/shannon-capacity-odd-cycles/blob/1fe5dbb8e086229fd2dbcbf383cf03e8f468fb68/lean/c15/Record.lean',
  },
}
