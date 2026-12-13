import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, CalendarSearch, RotateCcw, Search } from 'lucide-react';
import { fetchEventsRequest, searchEventsRequest } from '../lib/eventsApi';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { LoadingState } from '../components/common/LoadingState';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorState } from '../components/common/ErrorState';
import { Pagination } from '../components/common/Pagination';
import { EventCard } from '../components/events/EventCard';

const DEFAULT_CATEGORIES = [
  'Conference',
  'Technology',
  'Music',
  'Workshop',
  'Design',
  'Sports',
];

function validateRangeFilters({ dateFrom, dateTo, minPrice, maxPrice }) {
  if (dateFrom && dateTo && dateFrom > dateTo) {
    return 'Date From cannot be later than Date To.';
  }

  const hasMin = minPrice !== '';
  const hasMax = maxPrice !== '';
  const parsedMin = hasMin ? Number(minPrice) : null;
  const parsedMax = hasMax ? Number(maxPrice) : null;

  if ((hasMin && (Number.isNaN(parsedMin) || parsedMin < 0)) ||
      (hasMax && (Number.isNaN(parsedMax) || parsedMax < 0))) {
    return 'Prices cannot be negative.';
  }

  if (hasMin && hasMax && parsedMin > parsedMax) {
    return 'Minimum price cannot exceed maximum price.';
  }

  return null;
}

export function EventsPage() {
  const [searchInput, setSearchInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [category, setCategory] = useState('');
  const [date, setDate] = useState('');
  const [dateFromInput, setDateFromInput] = useState('');
  const [dateToInput, setDateToInput] = useState('');
  const [minPriceInput, setMinPriceInput] = useState('');
  const [maxPriceInput, setMaxPriceInput] = useState('');
  const [appliedDateFrom, setAppliedDateFrom] = useState('');
  const [appliedDateTo, setAppliedDateTo] = useState('');
  const [appliedMinPrice, setAppliedMinPrice] = useState('');
  const [appliedMaxPrice, setAppliedMaxPrice] = useState('');
  const [filterError, setFilterError] = useState(null);
  const [sortOption, setSortOption] = useState('eventDate:asc');
  const [page, setPage] = useState(1);

  const [sortBy, sortOrder] = sortOption.split(':');
  const hasActiveFilters = Boolean(
    appliedQuery ||
      category ||
      date ||
      appliedDateFrom ||
      appliedDateTo ||
      appliedMinPrice !== '' ||
      appliedMaxPrice !== ''
  );
  const hasAnyFilterState =
    hasActiveFilters ||
    Boolean(
      searchInput ||
        dateFromInput ||
        dateToInput ||
        minPriceInput !== '' ||
        maxPriceInput !== '' ||
        filterError
    );

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: [
      'events',
      {
        appliedQuery,
        category,
        date,
        appliedDateFrom,
        appliedDateTo,
        appliedMinPrice,
        appliedMaxPrice,
        sortBy,
        sortOrder,
        page,
      },
    ],
    queryFn: () => {
      const params = {
        page,
        limit: 9,
        sortBy,
        sortOrder,
      };
      if (hasActiveFilters) {
        return searchEventsRequest({
          ...params,
          q: appliedQuery || undefined,
          category: category || undefined,
          date: date || undefined,
          dateFrom: appliedDateFrom ? `${appliedDateFrom}T00:00:00.000Z` : undefined,
          dateTo: appliedDateTo ? `${appliedDateTo}T23:59:59.999Z` : undefined,
          minPrice: appliedMinPrice !== '' ? Number(appliedMinPrice) : undefined,
          maxPrice: appliedMaxPrice !== '' ? Number(appliedMaxPrice) : undefined,
        });
      }
      return fetchEventsRequest(params);
    },
  });

  const events = data?.data?.events || [];
  const meta = data?.meta || { page: 1, totalPages: 1, total: 0 };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const validationMessage = validateRangeFilters({
      dateFrom: dateFromInput,
      dateTo: dateToInput,
      minPrice: minPriceInput,
      maxPrice: maxPriceInput,
    });

    if (validationMessage) {
      setFilterError(validationMessage);
      return;
    }

    setFilterError(null);
    setAppliedQuery(searchInput.trim());
    setAppliedDateFrom(dateFromInput);
    setAppliedDateTo(dateToInput);
    setAppliedMinPrice(minPriceInput);
    setAppliedMaxPrice(maxPriceInput);
    setPage(1);
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setAppliedQuery('');
    setCategory('');
    setDate('');
    setDateFromInput('');
    setDateToInput('');
    setMinPriceInput('');
    setMaxPriceInput('');
    setAppliedDateFrom('');
    setAppliedDateTo('');
    setAppliedMinPrice('');
    setAppliedMaxPrice('');
    setFilterError(null);
    setSortOption('eventDate:asc');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
          Upcoming Events
        </h1>
        <p className="text-sm sm:text-base text-ink-muted">
          Explore scheduled events, check real-time seat availability, and view event details.
        </p>
      </div>

      <Card className="p-4 sm:p-5">
        <form onSubmit={handleSearchSubmit} noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-5 relative">
              <label htmlFor="event-search-input" className="sr-only">
                Search events
              </label>
              <Search
                className="h-4 w-4 text-ink-subtle absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="event-search-input"
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by name, venue, or category..."
                className="w-full rounded-lg border border-slate-300 bg-surface pl-10 pr-3.5 py-2 text-sm text-ink placeholder:text-ink-subtle"
              />
            </div>

            <div className="lg:col-span-3">
              <label htmlFor="event-category-filter" className="sr-only">
                Filter by category
              </label>
              <select
                id="event-category-filter"
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-lg border border-slate-300 bg-surface px-3 py-2 text-sm text-ink"
              >
                <option value="">All categories</option>
                {DEFAULT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="event-date-filter" className="sr-only">
                Filter by date
              </label>
              <input
                id="event-date-filter"
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-lg border border-slate-300 bg-surface px-3 py-2 text-sm text-ink"
              />
            </div>

            <div className="lg:col-span-2 flex gap-2">
              <Button type="submit" className="flex-1">
                Search
              </Button>
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="space-y-1">
              <label
                htmlFor="event-date-from"
                className="block text-xs font-medium text-ink-muted"
              >
                Date from
              </label>
              <input
                id="event-date-from"
                type="date"
                value={dateFromInput}
                onChange={(e) => {
                  setDateFromInput(e.target.value);
                  if (filterError) setFilterError(null);
                }}
                className="w-full rounded-lg border border-slate-300 bg-surface px-3 py-2 text-sm text-ink"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="event-date-to"
                className="block text-xs font-medium text-ink-muted"
              >
                Date to
              </label>
              <input
                id="event-date-to"
                type="date"
                value={dateToInput}
                onChange={(e) => {
                  setDateToInput(e.target.value);
                  if (filterError) setFilterError(null);
                }}
                className="w-full rounded-lg border border-slate-300 bg-surface px-3 py-2 text-sm text-ink"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="event-min-price"
                className="block text-xs font-medium text-ink-muted"
              >
                Min price ($)
              </label>
              <input
                id="event-min-price"
                type="number"
                min="0"
                step="0.01"
                placeholder="0.00"
                value={minPriceInput}
                onChange={(e) => {
                  setMinPriceInput(e.target.value);
                  if (filterError) setFilterError(null);
                }}
                className="w-full rounded-lg border border-slate-300 bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-subtle tabular-nums"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="event-max-price"
                className="block text-xs font-medium text-ink-muted"
              >
                Max price ($)
              </label>
              <input
                id="event-max-price"
                type="number"
                min="0"
                step="0.01"
                placeholder="Any"
                value={maxPriceInput}
                onChange={(e) => {
                  setMaxPriceInput(e.target.value);
                  if (filterError) setFilterError(null);
                }}
                className="w-full rounded-lg border border-slate-300 bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-subtle tabular-nums"
              />
            </div>
          </div>

          {filterError ? (
            <div
              role="alert"
              className="mt-3 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{filterError}</span>
            </div>
          ) : null}
        </form>

        <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="event-sort" className="text-xs font-medium text-ink-muted">
              Sort by:
            </label>
            <select
              id="event-sort"
              value={sortOption}
              onChange={(e) => {
                setSortOption(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-surface px-2.5 py-1.5 text-xs font-medium text-ink"
            >
              <option value="eventDate:asc">Date (Soonest first)</option>
              <option value="eventDate:desc">Date (Latest first)</option>
              <option value="ticketPrice:asc">Price (Low to High)</option>
              <option value="ticketPrice:desc">Price (High to Low)</option>
              <option value="name:asc">Name (A–Z)</option>
            </select>
          </div>

          {hasAnyFilterState ? (
            <Button variant="ghost" size="sm" onClick={handleResetFilters}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Clear filters
            </Button>
          ) : null}
        </div>
      </Card>

      {isLoading ? (
        <LoadingState label="Loading upcoming events..." />
      ) : isError ? (
        <ErrorState
          title="Unable to load events"
          message={error?.message || 'Could not retrieve upcoming events.'}
          onRetry={() => refetch()}
        />
      ) : events.length === 0 ? (
        <EmptyState
          icon={CalendarSearch}
          title={hasActiveFilters ? 'No matching events found' : 'No upcoming events yet'}
          description={
            hasActiveFilters
              ? 'Try adjusting your search query, category, date range, or price filters.'
              : 'Upcoming events created by administrators will appear here.'
          }
          action={
            hasActiveFilters ? (
              <Button variant="secondary" size="sm" onClick={handleResetFilters}>
                Reset filters
              </Button>
            ) : null
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {events.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>

          <Pagination
            page={meta.page}
            totalPages={meta.totalPages}
            total={meta.total}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}
