import { Link } from 'react-router-dom';
import { Calendar, MapPin, Ticket, ArrowRight } from 'lucide-react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { getButtonClasses } from '../ui/Button';
import { formatCurrency, formatEventDateTime } from '../../utils/formatters';

function getSeatBadge(availableSeats, totalSeats) {
  if (availableSeats <= 0) {
    return { label: 'Sold out', tone: 'danger' };
  }
  if (totalSeats > 0 && availableSeats / totalSeats <= 0.2) {
    return { label: `${availableSeats} seats left`, tone: 'warning' };
  }
  return { label: `${availableSeats} available`, tone: 'success' };
}

export function EventCard({ event }) {
  const seatStatus = getSeatBadge(event.availableSeats, event.totalSeats);
  const isPast = new Date(event.eventDate).getTime() <= Date.now();

  return (
    <Card className="p-6 flex flex-col justify-between gap-5 hover:shadow-elevated transition-shadow">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <Badge tone="brand">{event.category}</Badge>
          {isPast ? (
            <Badge tone="neutral">Ended</Badge>
          ) : (
            <Badge tone={seatStatus.tone}>{seatStatus.label}</Badge>
          )}
        </div>

        <div className="space-y-1">
          <p className="text-xs font-medium text-ink-subtle tracking-wide uppercase">
            {event.eventCode}
          </p>
          <h2 className="text-lg font-semibold text-ink leading-snug">
            {event.name}
          </h2>
        </div>

        <div className="space-y-2 text-sm text-ink-muted pt-1">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-ink-subtle shrink-0" aria-hidden="true" />
            <span>{formatEventDateTime(event.eventDate)}</span>
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-ink-subtle shrink-0" aria-hidden="true" />
            <span>{event.venue}</span>
          </div>
          <div className="flex items-center gap-2">
            <Ticket className="h-4 w-4 text-ink-subtle shrink-0" aria-hidden="true" />
            <span>
              {event.availableSeats} / {event.totalSeats} seats
            </span>
          </div>
        </div>
      </div>

      <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs text-ink-subtle">Ticket price</p>
          <p className="text-lg font-bold text-ink">
            {formatCurrency(event.ticketPrice)}
          </p>
        </div>

        <Link
          to={`/events/${event.id}`}
          className={getButtonClasses({ variant: 'secondary', size: 'sm' })}
        >
          View details
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </Card>
  );
}
