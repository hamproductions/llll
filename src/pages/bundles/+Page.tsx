import { useMemo, useState } from 'react';
import { useData } from 'vike-react/useData';
import { Box, Grid, HStack, Stack, styled } from 'styled-system/jsx';
import { Metadata } from '~/components/layout/Metadata';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Table } from '~/components/ui/table';
import { Text } from '~/components/ui/text';
import type { BundleCoverageRow } from '~/utils/bundleCoverage';
import type { PageData } from './+data';

const statusLabels: Record<string, string> = {
  missing: 'Missing',
  processed: 'Processed',
  internal: 'Internal',
  'excluded-chart': 'Chart'
};

function formatSize(size: number) {
  if (size >= 1024 * 1024) return `${(size / 1024 / 1024).toFixed(1)} MB`;
  if (size >= 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${size} B`;
}

function matches(row: BundleCoverageRow, query: string, category: string, className: string) {
  if (category !== 'all' && !row.categories.includes(category)) return false;
  if (className !== 'all' && row.className !== className) return false;
  if (!query) return true;

  const haystack = `${row.label} ${row.ext} ${row.className} ${row.status} ${row.categories.join(' ')}`.toLowerCase();
  return haystack.includes(query);
}

export function Page() {
  const { summary, rows } = useData<PageData>();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [className, setClassName] = useState('all');

  const normalizedQuery = query.trim().toLowerCase();
  const classes = useMemo(() => [...new Set(rows.map((row) => row.className))].sort(), [rows]);
  const visibleRows = useMemo(
    () =>
      rows
        .filter((row) => matches(row, normalizedQuery, category, className))
        .slice(0, 1000),
    [rows, normalizedQuery, category, className]
  );
  const matchingCount = useMemo(
    () => rows.filter((row) => matches(row, normalizedQuery, category, className)).length,
    [rows, normalizedQuery, category, className]
  );

  return (
    <>
      <Metadata title="Bundle Coverage" />
      <Stack gap="6" py="6">
        <Stack gap="2">
          <Text fontSize={{ base: '3xl', md: '4xl' }} fontWeight="black">
            Bundle Coverage
          </Text>
          <Text color="fg.muted" maxW="5xl">
            Every bundle row from the game database, with chart excluded and processed outputs hidden by default.
          </Text>
        </Stack>

        <Grid gridTemplateColumns={{ base: '1fr', md: 'repeat(3, 1fr)', xl: 'repeat(6, 1fr)' }} gap="3">
          <Stat label="Rows" value={summary.totalRows} />
          <Stat label="Viewable/playable" value={summary.viewableRows} />
          <Stat label="Missing" value={summary.missingRows} tone="danger" />
          <Stat label="Processed" value={summary.processedRows} tone="success" />
          <Stat label="Chart excluded" value={summary.chartRows} />
          <Stat label="Internal" value={summary.internalRows} />
        </Grid>

        <Stack gap="3">
          <HStack gap="3" flexWrap="wrap">
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search label, extension, category"
              maxW="360px"
            />
            <styled.select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              style={{ minHeight: 40, minWidth: 220, padding: '0 12px', borderRadius: 8 }}
            >
              <option value="all">All categories</option>
              {summary.categories.map((entry) => (
                <option key={entry.category} value={entry.category}>
                  {entry.category} ({entry.missing}/{entry.viewable})
                </option>
              ))}
            </styled.select>
            <styled.select
              value={className}
              onChange={(event) => setClassName(event.target.value)}
              style={{ minHeight: 40, minWidth: 150, padding: '0 12px', borderRadius: 8 }}
            >
              <option value="all">All classes</option>
              {classes.map((entry) => (
                <option key={entry} value={entry}>
                  {entry}
                </option>
              ))}
            </styled.select>
          </HStack>
          <Text color="fg.muted" fontSize="sm">
            Showing {visibleRows.length} of {matchingCount} missing rows. Processed rows stay hidden and are summarized in the report.
          </Text>
        </Stack>

        <Grid gridTemplateColumns={{ base: '1fr', xl: '320px 1fr' }} gap="4" alignItems="start">
          <Box borderWidth="1px" borderRadius="lg" overflow="hidden">
            <Table.Root variant="outline">
              <Table.Head>
                <Table.Row>
                  <Table.Header>Category</Table.Header>
                  <Table.Header>Missing</Table.Header>
                </Table.Row>
              </Table.Head>
              <Table.Body>
                {summary.categories
                  .filter((entry) => entry.missing > 0)
                  .slice(0, 80)
                  .map((entry) => (
                    <Table.Row key={entry.category}>
                      <Table.Cell>
                        <Button variant="ghost" size="sm" onClick={() => setCategory(entry.category)}>
                          {entry.category}
                        </Button>
                      </Table.Cell>
                      <Table.Cell>{entry.missing}</Table.Cell>
                    </Table.Row>
                  ))}
              </Table.Body>
            </Table.Root>
          </Box>

          <Box borderWidth="1px" borderRadius="lg" overflowX="auto">
            <Table.Root variant="outline">
              <Table.Head>
                <Table.Row>
                  <Table.Header>Label</Table.Header>
                  <Table.Header>Class</Table.Header>
                  <Table.Header>Ext</Table.Header>
                  <Table.Header>Size</Table.Header>
                  <Table.Header>Status</Table.Header>
                  <Table.Header>Categories</Table.Header>
                  <Table.Header>Evidence</Table.Header>
                </Table.Row>
              </Table.Head>
              <Table.Body>
                {visibleRows.map((row) => (
                  <Table.Row key={row.uid}>
                    <Table.Cell>
                      <Text fontFamily="mono" fontSize="xs">
                        {row.label}
                      </Text>
                    </Table.Cell>
                    <Table.Cell>{row.className}</Table.Cell>
                    <Table.Cell>{row.ext}</Table.Cell>
                    <Table.Cell>{formatSize(row.size)}</Table.Cell>
                    <Table.Cell>
                      <Badge colorPalette={row.status === 'missing' ? 'red' : row.status === 'processed' ? 'green' : 'gray'}>
                        {statusLabels[row.status] ?? row.status}
                      </Badge>
                    </Table.Cell>
                    <Table.Cell>
                      <Text fontSize="xs">{row.categories.join(', ') || 'uncategorized'}</Text>
                    </Table.Cell>
                    <Table.Cell>
                      <Text fontFamily="mono" fontSize="xs" color="fg.muted">
                        {row.evidence || '-'}
                      </Text>
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table.Root>
          </Box>
        </Grid>
      </Stack>
    </>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: 'danger' | 'success' }) {
  return (
    <Box borderWidth="1px" borderRadius="lg" p="4" bg="bg.default">
      <Stack gap="1">
        <Text fontSize="sm" color="fg.muted">
          {label}
        </Text>
        <Text fontSize="2xl" fontWeight="black" color={tone === 'danger' ? 'red.500' : tone === 'success' ? 'green.500' : 'fg.default'}>
          {value.toLocaleString()}
        </Text>
      </Stack>
    </Box>
  );
}
