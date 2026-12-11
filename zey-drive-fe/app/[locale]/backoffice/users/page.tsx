"use client"

import * as React from 'react'
import { Search, Users } from 'lucide-react'
import { useRouter } from '@/i18n/routing'
import { searchUsers } from '@/lib/admin/ops'
import { AInput, ASelect, Empty, ErrorBox, LoadingBlock, PageHeader, Pager, StatusPill, fmtDate, useDebounced, useLoad } from '@/components/backoffice/kit'
import { DHead, DTable, Td, Th, Tr } from '@/components/backoffice/ops/table'

const ROLE_LABEL: Record<string, string> = { admin: 'Admin', data_entry: 'Data entry', student: 'Learner', user: 'Learner', moderator: 'Moderator', guest: 'Guest' }

export default function UsersPage() {
  const router = useRouter()
  const [q, setQ] = React.useState('')
  const [role, setRole] = React.useState('')
  const [status, setStatus] = React.useState('')
  const [page, setPage] = React.useState(0)
  const search = useDebounced(q, 300)
  const list = useLoad(() => searchUsers({ search, role, status, page, size: 25 }), [search, role, status, page])

  const reset = <T,>(fn: (v: T) => void) => (v: T) => {
    fn(v)
    setPage(0)
  }

  return (
    <div>
      <PageHeader title="Users" description="Learners and staff. Open a user to see entitlements, devices, payments and activity." />

      <div className="mb-3 flex flex-wrap gap-2">
        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-subtle-foreground" />
          <AInput autoFocus value={q} onChange={(e) => reset(setQ)(e.target.value)} placeholder="Search email, name or id" className="ps-8" aria-label="Search users" />
        </div>
        <ASelect value={role} onChange={(e) => reset(setRole)(e.target.value)} className="w-40" aria-label="Role">
          <option value="">All roles</option>
          <option value="student">Learners</option>
          <option value="admin">Admins</option>
          <option value="data_entry">Data entry</option>
        </ASelect>
        <ASelect value={status} onChange={(e) => reset(setStatus)(e.target.value)} className="w-36" aria-label="Status">
          <option value="">Any status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </ASelect>
      </div>

      {list.error ? (
        <ErrorBox error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <LoadingBlock rows={10} />
      ) : list.data.items.length === 0 ? (
        <Empty icon={Users} title="No users found" description={q || role || status ? 'Try a different search or filter.' : undefined} />
      ) : (
        <>
          <DTable className={list.loading ? 'opacity-60' : undefined}>
            <DHead>
              <Th>User</Th>
              <Th>Role</Th>
              <Th>Premium</Th>
              <Th>Email</Th>
              <Th>Status</Th>
              <Th>Joined</Th>
              <Th>Last login</Th>
            </DHead>
            <tbody>
              {list.data.items.map((u) => (
                <Tr key={u.id} onClick={() => router.push(`/backoffice/users/${u.id}`)}>
                  <Td>
                    <span className="font-medium">{u.email}</span>
                    {u.fullName && <span className="block text-xs text-muted-foreground">{u.fullName}</span>}
                  </Td>
                  <Td>{ROLE_LABEL[u.role?.toLowerCase()] ?? u.role}</Td>
                  <Td>{u.hasActiveSubscription ? <StatusPill status="active" label="premium" /> : <span className="text-xs text-muted-foreground">free</span>}</Td>
                  <Td>{u.emailVerified ? <span className="text-xs text-success">verified</span> : <span className="text-xs text-muted-foreground">unverified</span>}</Td>
                  <Td><StatusPill status={u.isActive === false ? 'inactive' : 'active'} /></Td>
                  <Td className="whitespace-nowrap text-muted-foreground">{fmtDate(u.createdAt, false)}</Td>
                  <Td className="whitespace-nowrap text-muted-foreground">{fmtDate(u.lastLoginAt)}</Td>
                </Tr>
              ))}
            </tbody>
          </DTable>
          <Pager page={list.data.page} totalPages={list.data.totalPages} total={list.data.totalElements} onPage={setPage} />
          {list.data.clientFiltered && <p className="mt-1 text-xs text-subtle-foreground">Filtered in the browser over the newest 1,000 users (the server does not filter yet).</p>}
        </>
      )}
    </div>
  )
}
