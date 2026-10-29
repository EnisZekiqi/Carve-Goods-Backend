# Drizzle repository cookbook

This is a copyable reference for the database/repository layer in this Express + TypeScript + PostgreSQL project.

The examples use Drizzle’s SQL-like API and assume:

```ts
import { db } from "../db";
import { addresses, users, products, orders, orderItems } from "../db/schema";
import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  gte,
  ilike,
  inArray,
  isNotNull,
  isNull,
  lt,
  lte,
  ne,
  not,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
```

The exact imports should be reduced to only what a file uses.

## 1. What a repository should do

A repository translates an application operation into database queries.

Good repository responsibilities:

- select rows and columns;
- insert rows;
- update rows;
- delete rows;
- join related tables;
- build safe dynamic filters;
- enforce ownership in query conditions;
- execute transactions when several database operations must be atomic;
- return typed database results or `null` where a row was not found.

A repository should not know about:

- Express `Request` or `Response`;
- cookies or JWTs;
- HTTP status codes;
- JSON response shapes;
- whether an error should become `400` or `500`.

The controller extracts HTTP data, the service applies use-case rules, and the repository persists data.

## 2. Schema-to-TypeScript mental model

Given this schema:

```ts
export const addresses = pgTable("addresses", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull().references(() => users.uuid),
  recipientName: text("recipient_name").notNull(),
  addressLine2: text("address_line2"),
  isDefault: boolean("is_default").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
```

Drizzle infers two useful types:

```ts
type Address = typeof addresses.$inferSelect;
type NewAddress = typeof addresses.$inferInsert;
```

`Address` represents a row returned from the database. `NewAddress` represents data accepted by an insert. Columns with database defaults may be optional in `NewAddress`.

For a PATCH DTO, do not reuse the entire insert type blindly. Define the fields that the client is allowed to change:

```ts
export type AddressUpdate = Partial<Pick<
  typeof addresses.$inferInsert,
  | "recipientName"
  | "phone"
  | "addressLine1"
  | "addressLine2"
  | "city"
  | "postalCode"
  | "country"
  | "isDefault"
>>;
```

This prevents `id`, `userId`, `createdAt`, and other protected fields from entering an update operation.

## 3. SELECT queries

### Select every column

```ts
const rows = await db
  .select()
  .from(addresses);
```

The result is an array, even when the query finds one row:

```ts
Address[];
```

### Select selected columns

Prefer a partial selection when the caller does not need every column:

```ts
const rows = await db
  .select({
    id: addresses.id,
    recipientName: addresses.recipientName,
    city: addresses.city,
    isDefault: addresses.isDefault,
  })
  .from(addresses);
```

The output keys are the keys in the selection object, not necessarily the database column names.

### Select one row

```ts
const [address] = await db
  .select()
  .from(addresses)
  .where(eq(addresses.id, addressId));

return address ?? null;
```

Never assume `[0]` exists. A missing row produces `undefined`.

### Select one owned row

For user-owned data, always include the owner in the same query:

```ts
const [address] = await db
  .select()
  .from(addresses)
  .where(
    and(
      eq(addresses.id, addressId),
      eq(addresses.userId, userId),
    ),
  );

return address ?? null;
```

This is both a lookup and an authorization boundary. Do not fetch by ID first and check the user later unless there is a specific reason.

### Equality and comparison conditions

```ts
eq(addresses.city, "Pristina")
ne(addresses.city, "Pristina")
gt(products.stock, 0)
gte(products.stock, 1)
lt(products.stock, 100)
lte(products.stock, 100)
```

### Combining conditions

```ts
where(
  and(
    eq(addresses.userId, userId),
    eq(addresses.isDefault, true),
  ),
)
```

```ts
where(
  or(
    ilike(addresses.city, "%pristina%"),
    ilike(addresses.country, "%kosovo%"),
  ),
)
```

Negate a condition with `not`:

```ts
where(not(eq(addresses.isDefault, true)))
```

### NULL conditions

SQL `NULL` must not be compared with `eq(column, null)`.

```ts
where(isNull(addresses.addressLine2))
where(isNotNull(addresses.addressLine2))
```

To set a nullable column to `NULL`, pass `null` in the update object:

```ts
await db
  .update(addresses)
  .set({ addressLine2: null })
  .where(eq(addresses.id, addressId));
```

### Arrays and ranges

```ts
inArray(addresses.city, ["Pristina", "Prizren"])
notInArray(addresses.city, ["Unknown"])
between(products.price, "10.00", "100.00")
```

Import `notInArray` and `between` when using them.

### LIKE and ILIKE search

```ts
ilike(products.name, `%${term}%`)
like(products.name, `${prefix}%`)
```

Use `ilike` for case-insensitive PostgreSQL search. Keep user input as a parameter passed through Drizzle; do not concatenate raw SQL manually.

### Dynamic filters

Build conditions as data, then combine them:

```ts
const filters: SQL[] = [
  eq(products.categoryId, categoryId),
];

if (searchTerm) {
  filters.push(ilike(products.name, `%${searchTerm}%`));
}

if (minPrice !== undefined) {
  filters.push(gte(products.price, String(minPrice)));
}

if (maxPrice !== undefined) {
  filters.push(lte(products.price, String(maxPrice)));
}

const rows = await db
  .select()
  .from(products)
  .where(and(...filters));
```

If a query has no mandatory filter, avoid accidentally constructing an invalid or overly broad query. Use `undefined` deliberately:

```ts
const whereClause = filters.length > 0 ? and(...filters) : undefined;

const rows = await db
  .select()
  .from(products)
  .where(whereClause);
```

For user-owned queries, put the ownership condition in the initial array so an empty optional filter can never remove authorization:

```ts
const filters: SQL[] = [eq(addresses.userId, userId)];

if (city) filters.push(ilike(addresses.city, `%${city}%`));
```

### Ordering

```ts
const rows = await db
  .select()
  .from(addresses)
  .where(eq(addresses.userId, userId))
  .orderBy(desc(addresses.isDefault), asc(addresses.createdAt));
```

Always make pagination ordering deterministic. If two rows can have the same primary sort value, add a unique tie-breaker:

```ts
.orderBy(desc(addresses.createdAt), asc(addresses.id))
```

Do not accept arbitrary column names from a client and insert them into SQL. Map allowed public sort keys to known columns:

```ts
const sortColumn = sortBy === "city"
  ? addresses.city
  : addresses.createdAt;
```

### Limit and offset pagination

```ts
const page = Math.max(1, requestedPage);
const limit = Math.min(Math.max(1, requestedLimit), 100);
const offset = (page - 1) * limit;

const items = await db
  .select()
  .from(addresses)
  .where(eq(addresses.userId, userId))
  .orderBy(desc(addresses.createdAt), asc(addresses.id))
  .limit(limit)
  .offset(offset);
```

For very large tables, cursor pagination is usually more stable than large offsets:

```ts
const filters: SQL[] = [eq(addresses.userId, userId)];

if (cursor) {
  filters.push(lt(addresses.createdAt, cursor.createdAt));
}

const items = await db
  .select()
  .from(addresses)
  .where(and(...filters))
  .orderBy(desc(addresses.createdAt), desc(addresses.id))
  .limit(limit + 1);
```

The repository can return one extra item to determine whether another page exists.

### Count and pagination metadata

```ts
const [items, countRows] = await Promise.all([
  db
    .select()
    .from(products)
    .where(whereClause)
    .limit(limit)
    .offset(offset),
  db
    .select({ total: count() })
    .from(products)
    .where(whereClause),
]);

const total = countRows[0]?.total ?? 0;

return {
  items,
  total,
  page,
  limit,
  totalPages: Math.ceil(total / limit),
};
```

`Promise.all` is appropriate for independent reads outside a transaction. If the results must represent one consistent transactional state, run them through the same transaction instead.

### Distinct, group, and aggregate

```ts
const cities = await db
  .selectDistinct({ city: addresses.city })
  .from(addresses)
  .where(eq(addresses.userId, userId));
```

```ts
const counts = await db
  .select({
    categoryId: products.categoryId,
    productCount: count(products.id),
  })
  .from(products)
  .groupBy(products.categoryId);
```

Use `having` for a condition applied after grouping:

```ts
const counts = await db
  .select({
    categoryId: products.categoryId,
    productCount: count(products.id),
  })
  .from(products)
  .groupBy(products.categoryId)
  .having(gt(count(products.id), 5));
```

## 4. JOIN queries

### Inner join

An inner join returns rows where both sides match:

```ts
const rows = await db
  .select({
    orderId: orders.id,
    status: orders.status,
    productId: orderItems.productId,
    quantity: orderItems.quantity,
  })
  .from(orders)
  .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
  .where(eq(orders.userId, userId));
```

### Left join

A left join keeps the left-side row even when the right side is absent:

```ts
const rows = await db
  .select({
    categoryId: categories.id,
    categoryName: categories.name,
    productId: products.id,
    productName: products.name,
  })
  .from(categories)
  .leftJoin(products, eq(products.categoryId, categories.id));
```

Joined nullable rows may be `null`, so handle them in the service or response mapper.

### Join and ownership

Do not assume a join automatically protects user data. Keep the owner condition:

```ts
const rows = await db
  .select({
    orderId: orders.id,
    productName: products.name,
    quantity: orderItems.quantity,
  })
  .from(orders)
  .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
  .innerJoin(products, eq(products.id, orderItems.productId))
  .where(
    and(
      eq(orders.id, orderId),
      eq(orders.userId, userId),
    ),
  );
```

## 5. INSERT queries

### Insert one row

```ts
const [created] = await db
  .insert(addresses)
  .values({
    userId,
    recipientName,
    phone,
    addressLine1,
    addressLine2,
    city,
    postalCode,
    country,
    isDefault: false,
  })
  .returning();

return created;
```

Column properties use the TypeScript/schema names, such as `recipientName`. Drizzle maps them to SQL names such as `recipient_name`.

### Insert many rows

```ts
const created = await db
  .insert(addresses)
  .values([
    firstAddress,
    secondAddress,
  ])
  .returning();
```

### Return only selected fields

```ts
const [created] = await db
  .insert(addresses)
  .values(newAddress)
  .returning({
    id: addresses.id,
    city: addresses.city,
  });
```

### Insert and ignore a conflict

```ts
await db
  .insert(users)
  .values(user)
  .onConflictDoNothing({
    target: users.email,
  });
```

Use this only when “already exists” should be treated as a no-op. If the caller needs to know that a conflict happened, inspect the returned rows or handle the database error explicitly.

### Upsert one row

```ts
const [saved] = await db
  .insert(users)
  .values({
    uuid,
    email,
    name,
    password,
  })
  .onConflictDoUpdate({
    target: users.uuid,
    set: {
      name,
      email,
    },
  })
  .returning();
```

### Upsert with a composite target

```ts
await db
  .insert(cart_items)
  .values({ cartId, productId, quantity })
  .onConflictDoUpdate({
    target: [cart_items.cartId, cart_items.productId],
    set: {
      quantity: sql`${cart_items.quantity} + ${quantity}`,
    },
  });
```

## 6. UPDATE queries

### Update a row

```ts
const [updated] = await db
  .update(addresses)
  .set({
    city: "Pristina",
    updatedAt: new Date(),
  })
  .where(
    and(
      eq(addresses.id, addressId),
      eq(addresses.userId, userId),
    ),
  )
  .returning();

return updated ?? null;
```

### Partial update

```ts
const updateData: AddressUpdate & { updatedAt: Date } = {
  updatedAt: new Date(),
};

if (input.city !== undefined) updateData.city = input.city;
if (input.phone !== undefined) updateData.phone = input.phone;
if (input.addressLine2 !== undefined) {
  updateData.addressLine2 = input.addressLine2;
}

const [updated] = await db
  .update(addresses)
  .set(updateData)
  .where(
    and(
      eq(addresses.id, addressId),
      eq(addresses.userId, userId),
    ),
  )
  .returning();
```

Drizzle ignores `undefined` values in update objects, and `null` sets a nullable column to `NULL`. Even though the ORM supports this, explicitly building an allowlisted update object makes the intended behavior clear and protects against unwanted keys.

### Arithmetic update

Use `sql` when the new value depends on the current value:

```ts
const [updated] = await db
  .update(products)
  .set({
    stock: sql`${products.stock} - ${quantity}`,
    updatedAt: new Date(),
  })
  .where(
    and(
      eq(products.id, productId),
      gte(products.stock, quantity),
    ),
  )
  .returning();
```

The condition prevents stock from becoming negative. This is safer than reading stock into JavaScript and then writing a calculated value because another request could change the stock between those two queries.

### Conditional update as an authorization check

An update that returns zero rows means the row either does not exist or does not belong to the user:

```ts
const updatedRows = await db
  .update(addresses)
  .set(updateData)
  .where(
    and(
      eq(addresses.id, addressId),
      eq(addresses.userId, userId),
    ),
  )
  .returning();

if (updatedRows.length === 0) {
  return null;
}

return updatedRows[0];
```

### Update and return joined data

PostgreSQL supports returning selected fields from an update, and Drizzle supports PostgreSQL update-from patterns. Use this when the response genuinely needs related data; otherwise, a separate clear query may be easier to maintain.

## 7. DELETE queries

### Delete one owned row

```ts
const [deleted] = await db
  .delete(addresses)
  .where(
    and(
      eq(addresses.id, addressId),
      eq(addresses.userId, userId),
    ),
  )
  .returning();

return deleted ?? null;
```

### Delete without returning the row

```ts
const result = await db
  .delete(addresses)
  .where(eq(addresses.id, addressId));
```

When the API needs to distinguish “deleted” from “not found,” use `.returning()` and inspect the result.

### Soft delete

If history or recovery matters, add a nullable `deletedAt` column and update it instead of deleting:

```ts
const [deleted] = await db
  .update(addresses)
  .set({
    deletedAt: new Date(),
    updatedAt: new Date(),
  })
  .where(
    and(
      eq(addresses.id, addressId),
      eq(addresses.userId, userId),
      isNull(addresses.deletedAt),
    ),
  )
  .returning();
```

Every normal SELECT must then filter out deleted rows, or the application should centralize that filter.

## 8. SQL expressions

Use Drizzle operators first. Use `sql` for an expression that the normal API does not express clearly.

```ts
const rows = await db
  .select({
    id: products.id,
    lowerName: sql<string>`lower(${products.name})`,
  })
  .from(products);
```

Values interpolated into `sql` are parameterized by Drizzle:

```ts
where(sql`${products.stock} >= ${minimumStock}`)
```

Do not use string concatenation with user input:

```ts
// Do not do this:
sql.raw(`name = '${userInput}'`)
```

`sql.raw` is for trusted SQL fragments such as known identifiers or SQL keywords, not arbitrary request data.

## 9. Subqueries and CTEs

### Subquery

```ts
const activeProducts = db
  .select({
    id: products.id,
    name: products.name,
  })
  .from(products)
  .where(gt(products.stock, 0))
  .as("active_products");

const rows = await db
  .select()
  .from(activeProducts);
```

### Common table expression

```ts
const activeProducts = db.$with("active_products").as(
  db
    .select({
      id: products.id,
      name: products.name,
    })
    .from(products)
    .where(gt(products.stock, 0)),
);

const rows = await db
  .with(activeProducts)
  .select()
  .from(activeProducts);
```

Use CTEs when they make a complex query easier to understand or when one derived result is reused within a statement. Do not use them merely to make a simple query look advanced.

## 10. Transactions

### Basic transaction

```ts
await db.transaction(async (tx) => {
  await tx.update(products).set({ stock: sql`${products.stock} - 1` });
  await tx.insert(orderItems).values(item);
});
```

If a statement throws, the transaction rolls back. Every query that must be atomic must use `tx`, not the global `db`.

### Return a value from a transaction

```ts
const updatedOrder = await db.transaction(async (tx) => {
  await tx.insert(orders).values(order);

  const [created] = await tx
    .select()
    .from(orders)
    .where(eq(orders.id, order.id));

  return created ?? null;
});
```

The value returned by the transaction callback becomes the result of `db.transaction`.

### Return multiple results separately

```ts
const result = await db.transaction(async (tx) => {
  const [user] = await tx
    .select({
      id: users.uuid,
      email: users.email,
    })
    .from(users)
    .where(eq(users.uuid, userId));

  const userAddresses = await tx
    .select()
    .from(addresses)
    .where(eq(addresses.userId, userId));

  return {
    user,
    userAddresses,
  };
});

result.user;
result.userAddresses;
```

The pattern is always:

```ts
const first = await tx.someQuery();
const second = await tx.someOtherQuery();

return {
  first,
  second,
};
```

For one-row queries, destructure the array. For many-row queries, return the array.

### Address default transaction

```ts
async function makeAddressDefault(
  userId: string,
  addressId: string,
  updateData: AddressUpdate,
) {
  return db.transaction(async (tx) => {
    const [target] = await tx
      .select({ id: addresses.id })
      .from(addresses)
      .where(
        and(
          eq(addresses.id, addressId),
          eq(addresses.userId, userId),
        ),
      );

    if (!target) {
      return null;
    }

    await tx
      .update(addresses)
      .set({
        isDefault: false,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(addresses.userId, userId),
          eq(addresses.isDefault, true),
        ),
      );

    const [updated] = await tx
      .update(addresses)
      .set({
        ...updateData,
        isDefault: true,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(addresses.id, addressId),
          eq(addresses.userId, userId),
        ),
      )
      .returning();

    return updated ?? null;
  });
}
```

For `isDefault: false` or omitted `isDefault`, a normal single-row update is enough. Do not unset the current default unless the request is explicitly making another address default.

### Transaction boundaries

If one repository owns the entire atomic operation, the repository can own the transaction:

```text
AddressRepository.makeDefaultAddress()
    └── db.transaction(...)
```

If a use case coordinates multiple repositories, the service should own the transaction and pass the transaction executor into repository functions:

```text
CheckoutService.checkout()
    └── db.transaction(...)
          ├── OrdersRepository.create(tx, ...)
          ├── InventoryRepository.decrease(tx, ...)
          └── CartRepository.clear(tx, ...)
```

The rule is: the layer that knows the complete atomic business operation should own the transaction boundary.

### Rollback deliberately

```ts
await db.transaction(async (tx) => {
  const [product] = await tx
    .select()
    .from(products)
    .where(eq(products.id, productId));

  if (!product || product.stock < quantity) {
    tx.rollback();
  }

  await tx
    .update(products)
    .set({ stock: sql`${products.stock} - ${quantity}` })
    .where(eq(products.id, productId));
});
```

Alternatively, throw a domain error. Either way, do not continue after a business rule has failed.

### Nested transactions and savepoints

Drizzle supports nested transactions as savepoints:

```ts
await db.transaction(async (tx) => {
  await tx.update(users).set({ name: "Updated" });

  await tx.transaction(async (nestedTx) => {
    await nestedTx.insert(addresses).values(address);
  });
});
```

Use nested transactions only when the partial rollback behavior is intentional. Most use cases need one clear transaction, not several nested layers.

### Transaction configuration

For PostgreSQL, Drizzle supports transaction options such as isolation level:

```ts
await db.transaction(
  async (tx) => {
    // atomic work
  },
  {
    isolationLevel: "read committed",
    accessMode: "read write",
  },
);
```

Use stronger isolation only when the business operation needs it. Higher isolation can increase contention and serialization failures.

## 11. Concurrency and database constraints

Application checks alone are not enough for concurrent requests.

Bad pattern:

```text
request A checks: no default exists
request B checks: no default exists
request A inserts default
request B inserts default
```

Use a database constraint as the final protection. The addresses table already uses a partial unique index so only one `is_default = true` row can exist per user.

The application should still implement friendly behavior and map a known constraint violation to a useful response such as `409 Conflict`.

For inventory, do not read and then write a calculated value in separate statements. Use a conditional update:

```ts
const changed = await db
  .update(products)
  .set({ stock: sql`${products.stock} - ${quantity}` })
  .where(
    and(
      eq(products.id, productId),
      gte(products.stock, quantity),
    ),
  )
  .returning({ id: products.id });

if (changed.length === 0) {
  // Product missing or insufficient stock.
}
```

The condition and update are one SQL statement.

## 12. Repository result conventions

Use consistent return shapes:

```text
findMany(...) → Row[]
findOne(...)  → Row | null
create(...)   → Row
update(...)   → Row | null
delete(...)   → Row | null
count(...)    → number
```

Avoid returning raw arrays for every operation when the caller needs to know whether one row was found.

Good names are precise:

```ts
getAddressesByUserId()
findAddressByIdForUser()
createAddress()
updateAddressForUser()
deleteAddressForUser()
```

`getAddress()` is ambiguous if it returns many rows. Prefer `getAddresses()` or `findAddressesByUserId()`.

## 13. Error strategy

The repository should normally return `null` for an expected missing row and throw unexpected database errors.

```ts
const [updated] = await db
  .update(addresses)
  .set(updateData)
  .where(ownerCondition)
  .returning();

return updated ?? null;
```

The controller or service maps `null` to `404`.

Do not expose raw database errors:

```ts
catch (error) {
  console.error("Failed to update address", error);
  return res.status(500).json({ message: "Internal server error" });
}
```

In a larger application, use typed domain errors and centralized error middleware rather than repeating `try/catch` in every controller.

## 14. Production repository checklist

Before considering a repository method complete, ask:

- Does every user-owned query include the owner condition?
- Can a caller update protected columns?
- Does a missing row return `null` instead of causing an exception?
- Does an update return the updated row if the service needs it?
- Are optional fields distinguished from explicit `false`, `0`, and `null`?
- Does a multi-step invariant use a transaction?
- Does every query inside the transaction use `tx`?
- Does the transaction return the required result?
- Is there a database constraint backing the important invariant?
- Are duplicate/constraint errors mapped cleanly?
- Are pagination limits bounded?
- Is sorting restricted to known columns?
- Are selected columns limited when sensitive data is present?
- Are empty arrays and missing rows handled intentionally?
- Are timestamps updated consistently?
- Does the query remain understandable to another developer?

## 15. A repeatable implementation workflow

For every new feature:

1. Write the use case and invariants.
2. Inspect the schema and existing migrations.
3. Decide the endpoint contract and status codes.
4. Define the request DTO and allowed fields.
5. Add the route and authentication middleware.
6. Implement controller validation.
7. Implement the service use case.
8. Implement repository queries.
9. Add database constraints for important invariants.
10. Add a transaction only where multiple operations must be atomic.
11. Test success, validation, ownership, missing rows, conflicts, and rollback behavior.
12. Run TypeScript compilation and tests.
13. Review the diff and remove unused imports.

Use AI as a reviewer or explainer after writing your own hypothesis. Ask:

```text
Here is the invariant I need to preserve.
Here is the query I wrote.
Here is what I expect to happen if the second statement fails.
Review whether the transaction, ownership condition, and returned result are correct.
```

That workflow builds understanding instead of only producing code.

## Official references

- Drizzle select queries: https://orm.drizzle.team/docs/select
- Drizzle filter operators: https://orm.drizzle.team/docs/operators
- Drizzle joins: https://orm.drizzle.team/docs/joins
- Drizzle inserts and upserts: https://orm.drizzle.team/docs/insert
- Drizzle updates: https://orm.drizzle.team/docs/update
- Drizzle deletes: https://orm.drizzle.team/docs/delete
- Drizzle transactions: https://orm.drizzle.team/docs/transactions
- Drizzle conditional filters: https://orm.drizzle.team/docs/guides/conditional-filters-in-query
- Drizzle upsert guide: https://orm.drizzle.team/docs/guides/upsert
