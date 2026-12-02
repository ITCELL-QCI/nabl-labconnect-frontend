import type { Metadata } from 'next';
import { DemoShell } from '../_demo/DemoShell';
import { SearchResultsDemo } from '../_demo/SearchResultsDemo';

export const metadata: Metadata = { title: 'Showcase: search results' };

export default function Page() {
  return (
    <DemoShell>
      <SearchResultsDemo />
    </DemoShell>
  );
}
