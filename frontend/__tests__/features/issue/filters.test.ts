import { describe, expect, it, vi } from 'vitest'
import {
  dropUnknown,
  filterKey,
  isFiltered,
  issueQuery,
  NO_FILTERS,
  readFilters,
  UNASSIGNED,
  writeFilters,
  type IssueFilterValues,
} from '@/features/issue/filters'

const CHOSEN: IssueFilterValues = {
  projects: ['WEB', 'API'],
  statuses: ['s1'],
  assignees: [UNASSIGNED, 'p1'],
  priorities: ['urgent', 'none'],
}

describe('the filters kept in the browser', () => {
  it('are one value for each person, workspace and page', () => {
    const keys = [
      filterKey('ana', 'acme', { page: 'mine' }),
      filterKey('ana', 'acme', { page: 'all' }),
      filterKey('ana', 'acme', { page: 'project', projectKey: 'WEB' }),
      filterKey('ana', 'acme', { page: 'project', projectKey: 'API' }),
      filterKey('ana', 'nine', { page: 'mine' }),
      filterKey('lena', 'acme', { page: 'mine' }),
    ]
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('come back as they were, and leave nothing behind when cleared', () => {
    writeFilters('k', CHOSEN)
    expect(readFilters('k')).toEqual(CHOSEN)
    expect(readFilters('other')).toEqual(NO_FILTERS)
    writeFilters('k', NO_FILTERS)
    expect(localStorage.getItem('k')).toBeNull()
  })

  it.each(['{', '"text"', '{"projects":["WEB"]}', JSON.stringify({ ...CHOSEN, priorities: ['later'] })])(
    'are none when the stored value is broken: %s',
    (stored) => {
      localStorage.setItem('k', stored)
      expect(readFilters('k')).toEqual(NO_FILTERS)
    },
  )

  it('are none, without an error, when the browser refuses to store', () => {
    const refuse = () => {
      throw new DOMException('refused')
    }
    const read = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse)
    const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse)
    expect(() => writeFilters('k', CHOSEN)).not.toThrow()
    expect(readFilters('k')).toEqual(NO_FILTERS)
    read.mockRestore()
    write.mockRestore()
  })
})

describe('dropUnknown', () => {
  it('leaves out projects, statuses and people that are gone, never "unassigned" or a priority', () => {
    expect(dropUnknown(CHOSEN, { projects: ['API'], statuses: [], people: ['p2'] })).toEqual({
      projects: ['API'],
      statuses: [],
      assignees: [UNASSIGNED],
      priorities: ['urgent', 'none'],
    })
    expect(dropUnknown(CHOSEN, { projects: ['WEB', 'API'], statuses: ['s1'], people: ['p1'] })).toEqual(CHOSEN)
  })
})

describe('isFiltered', () => {
  it('is true with one value in any filter', () => {
    expect(isFiltered(NO_FILTERS)).toBe(false)
    expect(isFiltered({ ...NO_FILTERS, priorities: ['low'] })).toBe(true)
  })
})

describe('issueQuery', () => {
  it('names the page and every value', () => {
    expect(issueQuery({ page: 'all' }, NO_FILTERS)).toBe('')
    expect(issueQuery({ page: 'mine' }, NO_FILTERS)).toBe('?mine=true')
    expect(issueQuery({ page: 'all' }, CHOSEN)).toBe(
      '?project=WEB&project=API&status=s1&assignee=none&assignee=p1&priority=urgent&priority=none',
    )
  })

  it('asks only for the own project on a project page', () => {
    expect(issueQuery({ page: 'project', projectKey: 'OPS' }, { ...NO_FILTERS, projects: ['WEB'] })).toBe('?project=OPS')
  })
})
