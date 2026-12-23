import { Mail, Clock, MessageSquare, Rss } from 'lucide-react';
import { Card, CardContent } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Separator } from '../components/ui/separator';
import { useI18n } from '../context/i18n';
import { useDocumentTitle } from '../lib/useDocumentTitle';

const CONTACT_EMAIL = 'sprzwty@gmail.com';

export function ContactPage() {
  const { t } = useI18n();
  useDocumentTitle(t.nav.contact, t.contact.subtitle);

  const rows = [
    { icon: Mail, label: t.contact.email, value: CONTACT_EMAIL },
    { icon: Clock, label: t.contact.responseTime, value: t.contact.responseTimeValue },
    { icon: MessageSquare, label: t.contact.openTo, value: t.contact.openToValue },
  ];

  return (
    <div className="site-container-editorial py-12 sm:py-16">
      <div className="max-w-2xl mb-10">
        <h1 className="text-3xl sm:text-4xl tracking-tight text-foreground">{t.contact.title}</h1>
        <p className="mt-3 text-muted-foreground leading-relaxed">{t.contact.subtitle}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <Card>
          <CardContent className="flex flex-col gap-6 py-8">
            {rows.map(({ icon: Icon, label, value }, index) => (
              <div key={label}>
                <div className="flex items-start gap-4">
                  <div className="size-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
                    <Icon className="size-5 text-foreground" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">{label}</p>
                    <p className="text-sm mt-0.5 text-muted-foreground">{value}</p>
                  </div>
                </div>
                {index < rows.length - 1 && <Separator className="mt-6" />}
              </div>
            ))}
            <Button size="lg" className="w-full" asChild>
              <a href={`mailto:${CONTACT_EMAIL}`}>{t.contact.send}</a>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="py-8">
            <div className="flex items-center gap-2">
              <Rss className="size-4 text-brand" />
              <h2 className="text-foreground font-medium">{t.contact.newsletterTitle}</h2>
            </div>
            <p className="text-sm mt-2 mb-4 text-muted-foreground leading-relaxed">{t.contact.newsletterDesc}</p>
            <Button variant="outline" asChild>
              <a href="/feed.xml">{t.contact.subscribe}</a>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
