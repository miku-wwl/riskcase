import { expect, test } from 'vitest'
import { RiskCaseView } from '@/generated/riskcase-api'
import { confirmedCase, newestCase } from './case-state'

function snapshot(version: number) {
  const view = new RiskCaseView()
  view.version = version
  return view
}

test('late writes cannot roll back the case cache', () => {
  const current = snapshot(8)
  expect(newestCase(current, snapshot(7))).toBe(current)
  expect(newestCase(current, snapshot(8))).toBe(current)
  expect(newestCase(current, snapshot(9)).version).toBe(9)
})

test('a confirmed read can refresh data at the same business version', () => {
  const returned = snapshot(8)
  expect(confirmedCase(snapshot(8), returned)).toBe(returned)
  expect(confirmedCase(snapshot(9), returned).version).toBe(9)
})
