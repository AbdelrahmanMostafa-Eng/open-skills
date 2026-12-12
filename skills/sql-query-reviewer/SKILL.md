---
name: sql-query-reviewer
description: Reviews a SQL query for correctness and obvious performance problems, explains each issue, and suggests a fixed version. Use when the user asks to review, debug, fix, or optimize a SQL query, or asks why a query returns wrong results or runs slowly.
---

# SQL query reviewer

Find correctness bugs and common performance problems in a SQL query, then provide a fixed query the user can run.

## Steps

1. **Read the query and its context.** Note the database (PostgreSQL, MySQL, SQL Server, etc.) when stated, the tables involved, what the query is meant to do, and whether it is a `SELECT`, `UPDATE`, `DELETE`, or `INSERT`. If the intent or schema is unclear, state the assumption you are making.
2. **Check for correctness problems first:**
   - **Join fan-out:** a one-to-many join used with counts or sums can multiply rows and inflate results. Fix with a pre-aggregated subquery/CTE or by aggregating at the right grain.
   - **`NULL` handling:** `NOT IN` returns no rows when the subquery contains a `NULL`; prefer `NOT EXISTS`. Comparisons like `col = NULL` never match; use `IS NULL`. `WHERE` filters on outer-joined columns can silently turn a left join into an inner join.
   - **Missing predicate on writes:** `UPDATE` or `DELETE` without a `WHERE` (or with a tautology) affects every row. Flag it before anything else.
   - **Grouping and selection:** selected columns that are neither aggregated nor grouped produce errors or nondeterministic values.
   - **Duplicates and set logic:** `UNION` vs `UNION ALL`, unintended `DISTINCT` that hides a join problem, or missing deduplication.
3. **Check for obvious performance problems:**
   - **`SELECT *`:** fetches unneeded columns and can prevent index-only scans. Select only the columns needed.
   - **Functions on indexed columns in predicates:** `WHERE DATE(created_at) = ...` or `LOWER(email) = ...` prevents normal index use. Rewrite to a sargable range or computed/indexed expression.
   - **Leading-wildcard `LIKE '%x'`:** cannot use a btree index.
   - **Correlated subqueries** that run once per row when a join or window function would do.
   - **Missing filters/limits** on large scans when the question implies a narrow result.
4. **Output**, in this order:
   - Findings, most serious first. For each: what is wrong, why it matters (wrong results, data loss, or slowness), and the fix.
   - A corrected query, complete and runnable. Keep the original style and dialect where possible.
   - Assumptions and behavior changes: anything you inferred about schema or intent, and any change in what the query returns.
   - If performance is discussed, suggest how to confirm (for example `EXPLAIN`/`EXPLAIN ANALYZE` and checking an index on the filtered/joined columns) rather than claiming a speedup you did not measure.

## Rules

- Put correctness before performance. A fast wrong query is worse than a slow right one.
- Never run or invent data you were not given. If a problem depends on the schema or cardinality, say so.
- For `UPDATE`/`DELETE` without a `WHERE`, warn clearly and do not present an unscoped write as safe.
- Do not claim a query is "optimized" without evidence. Say "may be faster" and name what to measure.
- Keep the fix minimal. Do not rewrite a query into a different style unless the structure is the problem.
- Preserve the user's table and column names.

## Examples

**Input:** "PostgreSQL. Find each customer's order total. This query gives totals that are way too high for some customers."

```sql
SELECT c.id, c.name, SUM(o.amount) AS total
FROM customers c
JOIN orders o ON o.customer_id = c.id
LEFT JOIN payments p ON p.order_id = o.id
WHERE c.active = 'true'
GROUP BY c.id, c.name;
```

**Output**

1. **Join fan-out inflates `SUM` (wrong results):** `orders` is joined to `payments`, which is one-to-many. An order with 3 payments appears 3 times, so its `amount` is counted 3 times. This is why some totals are too high.
2. **`SELECT *` not present, but column choice is fine:** only needed columns are selected.
3. **`LEFT JOIN payments` is unused and risky:** `payments` is never selected or filtered on, but it multiplies rows. If you need payment data, aggregate it before joining.

Corrected query (keeps one row per order, then sums):

```sql
SELECT c.id, c.name, COALESCE(SUM(o.amount), 0) AS total
FROM customers c
JOIN orders o ON o.customer_id = c.id
WHERE c.active = TRUE
GROUP BY c.id, c.name;
```

If you also need payment totals, aggregate payments first so the join stays one-to-one per order:

```sql
SELECT c.id, c.name, COALESCE(SUM(o.amount), 0) AS order_total,
       COALESCE(SUM(paid.total_paid), 0) AS total_paid
FROM customers c
JOIN orders o ON o.customer_id = c.id
LEFT JOIN (
    SELECT order_id, SUM(amount) AS total_paid
    FROM payments
    GROUP BY order_id
) paid ON paid.order_id = o.id
WHERE c.active = TRUE
GROUP BY c.id, c.name;
```

Assumptions/behavior changes: assumed `c.active` is a boolean (compared as `'true'` string in the original); the fixed query uses `TRUE`. The unused `payments` join is removed in the first fix, so rows are no longer multiplied. Confirm with a customer that has multiple payments: `COUNT(*)` per order before and after should match the real number of orders.

**Input:** "Why does this delete remove every user?"

```sql
DELETE FROM users;
```

**Output**

1. **Missing `WHERE` clause (data loss):** this deletes every row in `users`. There is no filter limiting which users are affected.

A safe form targets explicit rows:

```sql
DELETE FROM users
WHERE id = 42;
```

Assumptions/behavior changes: replace `id = 42` with the real condition (for example an id list or a status flag). Before running any destructive query, confirm the rows with a matching `SELECT`:

```sql
SELECT *
FROM users
WHERE id = 42;
```

Run the `DELETE` only after the `SELECT` shows exactly the intended rows, and use a transaction/backup if the table matters.
