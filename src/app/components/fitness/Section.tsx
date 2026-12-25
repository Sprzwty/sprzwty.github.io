import type { ReactNode } from 'react';
import { Card, CardAction, CardContent, CardHeader } from '../ui/card';

export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <Card className="gap-4">
      <CardHeader className="px-4 sm:px-6">
        <h2 className="text-base leading-none">{title}</h2>
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      <CardContent className="px-4 sm:px-6">{children}</CardContent>
    </Card>
  );
}
