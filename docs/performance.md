# Search performance

Searching for stays from a home city with 1,933 stays in the catalogue: **1,882 ms → 166 ms** uncached (11× faster), and **25 ms** when the search is cached (75× faster). Each step below is its own commit, with the numbers in its message.

## How it's measured

```bash
cd backend
python manage.py benchmark_search                 # 2,000 generated stays, 30 runs per scenario
python manage.py benchmark_search --stays 5000 --runs 50
```

[`benchmark_search`](../backend/stays/management/commands/benchmark_search.py) builds a throwaway SQLite database (never your dev database). It loads the 16 demo stays plus 2,000 generated ones scattered across France (1,933 published in all) and about 670 bookings. Then it calls `GET /api/stays` through Django's test client, which goes through URL routing, the view, the search, serialisation and JSON rendering. The time on the wire isn't included. For each scenario it reports the median and 95th percentile after two warm-up requests, both with the cache cleared before each request ("cold") and with the result cached, plus the number of SQL queries.

CI runs it on every push and posts the table to the run's summary page.

## Results

Medians on a Windows laptop (Python 3.13, SQLite):

| Step | From Paris, quickest first<br>(1,933 results) | From Lyon, under 3 h<br>(317) | From Paris, 2 must-have features<br>(190) | From Bordeaux, free on a weekend<br>(1,901) |
| --- | ---: | ---: | ---: | ---: |
| Before | 1,882 ms | 1,296 ms | 119 ms | 1,764 ms |
| 1. Serialize once, after filtering | 289 ms | 152 ms | 32 ms | 288 ms |
| 2. Build result dicts directly | 166 ms | 132 ms | 20 ms | 170 ms |
| 3. Versioned cache, cold | 182 ms | 137 ms | 21 ms | 180 ms |
| 3. Versioned cache, cached | **25 ms** | **4.5 ms** | **3.2 ms** | **25 ms** |

The query count was already low before any of this: 3 queries per search (departure city, stays, prefetched features). A cached search runs 1, the departure city lookup.

On GitHub's CI runners, which are slower, the same benchmark gives 320 ms cold and 38 ms cached for the Paris search. The ratios are about the same.

## What the profiles showed

**1. The serializer was rebuilt for every stay.** The view called `StayCardSerializer(stay).data` once per stay. DRF builds a serializer's fields when it's created, so a search rebuilt them 1,933 times: 88% of the request in `cProfile`. The view also serialized each stay before checking the travel-time filter, so the Lyon search did all that work for 1,933 stays to return 317. The search moved into [`stays/search.py`](../backend/stays/search.py), filters first, and serializes the list in one pass.

**2. DRF's field machinery was still over half the time.** That included one `inspect.signature` call per stay, to decide whether `get_stay_type_display` should be called. `stay_card()` now builds the same dict directly. A test checks it against `StayCardSerializer` for every seeded stay, so the REST payload can't drift.

**3. Most searches repeat.** The home page runs the same "closest stays from Paris" search for every visitor from Paris. Results are now cached for 10 minutes. Instead of tracking which cached searches a change affects, cache keys include version tokens that signals replace:

- the *catalogue* version changes when a stay, a city, a feature or a stay's features change;
- the *availability* version changes when a booking is made or cancelled, and only searches with dates include it, so a booking doesn't empty the cache for everyone else.

Old entries are never read again and simply expire. Cold searches got about 15 ms slower, which is the cost of writing the cache.

## Trade-offs and limits

- **One cache for all workers.** The cache is in-process in development. With several workers, one worker's invalidation wouldn't reach another's memory, so production uses Redis (`REDIS_URL`), or one worker on the free demo.
- **Bulk updates bypass signals.** `QuerySet.update()` and `bulk_create()` don't send signals. Searches then catch up when entries expire (10 minutes).
- **Big responses.** The REST search returns every match. GraphQL clients page through results with `limit` and `offset`: 24 per page by default, 100 at most.

## What I'd try next

- **Pre-filter by distance in SQL.** For a travel-time search, skip stays whose straight-line distance already rules them out before planning journeys. Loading the stays and planning their journeys is what's left of a cold search.
- **Paginate the REST search** like the GraphQL one.
- **Profile on PostgreSQL** with a realistic catalogue. SQLite favours this workload because there's no network between Django and the database.
