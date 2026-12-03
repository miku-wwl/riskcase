import { useMemo, useState } from 'react'
import {
  Background,
  Controls,
  Handle,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps,
  type NodeTypes,
  MarkerType,
} from '@xyflow/react'
import type { GraphNodeView, RiskCaseView } from '@/generated/riskcase-api'
import { useTheme } from '@/context/theme-provider'
import { useLocale } from '@/features/locale/locale-provider'
import '@xyflow/react/dist/style.css'

export function RiskGraph({ caseView }: { caseView: RiskCaseView }) {
  const { t } = useLocale()
  const { resolvedTheme } = useTheme()
  const [selected, setSelected] = useState<GraphNodeView | null>(null)
  const nodes = useMemo<Node<GraphNodeView, 'riskNode'>[]>(() => {
    const col: Record<string, number> = {
      customer: 0,
      account: 1,
      transaction: 2,
      counterparty: 3,
    }
    const rowCount: Record<string, number> = {}
    return caseView.graphNodes.map((item) => {
      const row = rowCount[item.type] ?? 0
      rowCount[item.type] = row + 1
      return {
        id: item.id,
        type: 'riskNode',
        position: { x: (col[item.type] ?? 1) * 260 + 20, y: row * 125 + 24 },
        data: item,
        draggable: false,
      }
    })
  }, [caseView.graphNodes])
  const edges = useMemo<Edge[]>(
    () =>
      caseView.graphEdges.map((edge) => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
        label: edge.label,
        type: 'smoothstep',
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: edge.rationale ? 'var(--chart-3)' : 'var(--muted-foreground)',
        },
        style: {
          stroke: edge.rationale ? 'var(--chart-3)' : 'var(--muted-foreground)',
          strokeWidth: edge.rationale ? 2 : 1.5,
        },
        labelStyle: { fill: 'var(--foreground)', fontSize: 10 },
        labelBgStyle: { fill: 'var(--card)', fillOpacity: 0.88 },
        title: edge.rationale ?? undefined,
      })),
    [caseView.graphEdges]
  )
  const nodeTypes = useMemo<NodeTypes>(() => ({ riskNode: RiskGraphNode }), [])
  const maxRows = Math.max(
    1,
    ...Object.values(
      nodes.reduce<Record<string, number>>((counts, node) => {
        const kind = node.data.type
        counts[kind] = (counts[kind] ?? 0) + 1
        return counts
      }, {})
    )
  )
  return (
    <>
      <div className='h-[29rem] w-full border-y bg-muted/30'>
        {nodes.length === 0 ? (
          <div className='grid h-full place-items-center text-sm text-muted-foreground'>
            {t('当前告警没有可展示的关系数据。')}
          </div>
        ) : (
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            colorMode={resolvedTheme}
            onNodeClick={(_, node) => setSelected(node.data as GraphNodeView)}
            nodesDraggable={false}
            nodesConnectable={false}
            elementsSelectable
            fitView
            fitViewOptions={{ padding: 0.18, maxZoom: 1.2 }}
            minZoom={0.3}
            maxZoom={1.5}
            proOptions={{ hideAttribution: true }}
          >
            <Background color='var(--border)' gap={18} size={1} />
            <Controls position='bottom-left' showInteractive={false} />
          </ReactFlow>
        )}
        <div className='pointer-events-none sr-only'>
          {t(
            '图谱共 {nodes} 个实体节点和 {edges} 条关系，最多 {rows} 个同类实体。',
            { nodes: nodes.length, edges: edges.length, rows: maxRows }
          )}
        </div>
      </div>
      {selected && (
        <div className='space-y-1 px-6 py-3' aria-live='polite'>
          <p className='text-sm font-semibold'>{selected.label}</p>
          <p className='text-xs break-words text-muted-foreground'>
            {selected.detail}
          </p>
        </div>
      )}
    </>
  )
}

type RiskGraphNode = Node<GraphNodeView, 'riskNode'>
function RiskGraphNode({ data }: NodeProps<RiskGraphNode>) {
  const { t } = useLocale()
  const typeName =
    (
      {
        customer: t('客户'),
        account: t('账户'),
        transaction: t('交易'),
        counterparty: t('交易对手'),
      } as Record<string, string>
    )[data.type] ?? data.type
  return (
    <div
      className={`w-[188px] rounded-lg border bg-card p-3 shadow-md ${data.isAlertSubject ? 'border-ring ring-2 ring-ring/40' : 'border-border'}`}
    >
      <Handle
        type='target'
        position={Position.Left}
        className='!size-2 !border-background !bg-muted-foreground'
      />
      <div className='mb-1 flex items-center justify-between'>
        <span className='text-[9px] font-semibold tracking-[0.12em] text-primary uppercase'>
          {typeName}
        </span>
        {data.isAlertSubject && (
          <span className='rounded-full bg-muted px-1.5 py-0.5 text-[8px] font-semibold text-primary'>
            {t('告警主体')}
          </span>
        )}
      </div>
      <div
        className='truncate text-xs font-semibold text-foreground'
        title={data.label}
      >
        {data.label}
      </div>
      <div
        className='mt-1 line-clamp-2 text-[9px] leading-4 text-muted-foreground'
        title={data.detail}
      >
        {data.detail}
      </div>
      <Handle
        type='source'
        position={Position.Right}
        className='!size-2 !border-background !bg-muted-foreground'
      />
    </div>
  )
}
