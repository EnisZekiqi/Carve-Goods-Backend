# Backend production workflow

This guide describes a reliable way to build backend features in this project:

```text
HTTP request
    ↓
Route + authentication
    ↓
Controller: HTTP concerns and input validation
    ↓
Service: business rules and use-case orchestration
    ↓
Repository: database queries and transactions
    ↓
PostgreSQL
```

The purpose of the layers is not to create ceremony. Each layer should have one clear responsibility so that the feature is easier to reason about, test, and change.

## 1. Start with the use case

Before writing code, write down:

```text
Actor: authenticated user
Action: update one of their addresses
Input: address id and optional address fields
Rules:
  - the user may only access their own address
  - at least one field must be supplied
  - omitted fields remain unchanged
  - only one address can be default
Output: updated address
Failure cases:
  - unauthenticated
  - invalid input
  - address does not belong to user
  - database constraint failure
```

This list becomes the implementation and test plan. Do not begin with the SQL query before deciding the rules.

## 2. Route layer

Routes connect URLs to middleware and controllers. They should not contain business logic.

```ts
router.patch(
  "/:id",
  verifyToken,
  AddressController.updateAddress,
);
```

The route should answer only:

- Which HTTP method and URL are used?
- Which middleware must run first?
- Which controller handles the request?

Use a consistent mount path. If the router is mounted at `/api/addresses`, the route should normally be `/` or `/:id`, not `/address` again.

## 3. Controller layer

The controller is responsible for HTTP concerns:

- reading `req.params`, `req.query`, and `req.body`;
- getting the authenticated user ID;
- validating request shape and basic types;
- calling the service;
- converting the result into an HTTP response;
- choosing the status code.

The controller should not contain SQL, transactions, or complicated business rules.

### Authentication and ownership

Never trust a user ID from the request body:

```ts
const userId = req.user?.id;

if (!userId) {
  return res.status(401).json({ message: "Unauthorized" });
}
```

The client can provide an address ID, but the repository query must combine it with `userId`:

```ts
where(
  and(
    eq(addresses.id, addressId),
    eq(addresses.userId, userId),
  ),
)
```

Authentication says who the user is. The ownership condition says whether that user may access this particular row.

### Parameters need type narrowing

With Express and strict TypeScript, route parameters can be typed as `string | string[]`:

```ts
const { id: addressId } = req.params;

if (typeof addressId !== "string" || addressId.length === 0) {
  return res.status(400).json({
    message: "Valid address ID is required",
  });
}
```

### Create validation

For a create request, required fields must be present:

```ts
if (
  typeof recipientName !== "string" ||
  recipientName.trim() === "" ||
  typeof phone !== "string" ||
  phone.trim() === "" ||
  typeof addressLine1 !== "string" ||
  addressLine1.trim() === ""
) {
  return res.status(400).json({
    message: "Required address fields are missing or invalid",
  });
}
```

Truthiness checks such as `if (!value)` are quick, but they do not clearly validate types and can produce confusing behavior.

### PATCH validation

PATCH is different from POST. A missing field means “do not change it.”

```ts
const {
  recipientName,
  phone,
  addressLine1,
  addressLine2,
  city,
  postalCode,
  country,
  isDefault,
} = req.body;

const hasUpdate = [
  recipientName,
  phone,
  addressLine1,
  addressLine2,
  city,
  postalCode,
  country,
  isDefault,
].some((value) => value !== undefined);

if (!hasUpdate) {
  return res.status(400).json({
    message: "At least one field is required",
  });
}
```

Do not use `if (isDefault)` because `false` is a valid update. Use `isDefault !== undefined`.

For nullable fields, define the contract explicitly:

```text
undefined → do not change the field
null      → clear the field, if the database column is nullable
"value"   → replace the field
false     → explicitly set a boolean to false
```

### Never pass the entire request body to the database

This is unsafe:

```ts
db.update(addresses).set(req.body);
```

The client could attempt to update `id`, `userId`, `createdAt`, or other protected fields. Build an allowlisted object instead.

### HTTP status conventions

```text
200 OK                    successful GET, PATCH, DELETE response
201 Created               successful POST that created a row
204 No Content            successful operation with no response body
400 Bad Request           malformed or invalid input
401 Unauthorized          missing or invalid authentication
403 Forbidden             authenticated but not allowed, when distinct from 404
404 Not Found             requested resource does not exist or is not owned
409 Conflict              valid request conflicts with a database/business rule
500 Internal Server Error unexpected server failure
```

A GET should not return `201`. A PATCH that finds no owned row should not return `200` with `undefined`.

## 4. Service layer

The service represents a use case. It should not know about Express objects and should not return HTTP responses.

Good service responsibilities include:

- applying business rules;
- deciding whether an operation is allowed;
- coordinating multiple repositories;
- deciding when an operation needs a transaction;
- converting raw input into a use-case DTO.

Simple pass-through services are acceptable when the use case has no business logic yet. Do not add artificial logic just to make the service look busy.

### Prefer objects over many positional arguments

This is fragile:

```ts
updateAddress(addressId, userId, name, phone, line1, line2, city, postalCode, country, isDefault);
```

One swapped argument can compile incorrectly or produce a runtime bug.

Prefer:

```ts
type AddressUpdate = {
  recipientName?: string;
  phone?: string;
  addressLine1?: string;
  addressLine2?: string | null;
  city?: string;
  postalCode?: string;
  country?: string;
  isDefault?: boolean;
};

updateAddress(userId: string, addressId: string, updates: AddressUpdate);
```

The order of arguments is still important for IDs, but the update fields are named and cannot be accidentally shifted.

## 5. Repository layer

The repository owns persistence:

- `select` queries;
- `insert`, `update`, and `delete` queries;
- joins and filters;
- database transactions;
- returning database results.

It should not use `req`, `res`, cookies, or HTTP status codes.

### Basic update

```ts
static async updateAddress(
  userId: string,
  addressId: string,
  updates: AddressUpdate,
) {
  const updateData = {
    ...updates,
    updatedAt: new Date(),
  };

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

  return updated ?? null;
}
```

The `where` clause both finds the row and enforces ownership. Returning `null` gives the service/controller a clean way to produce `404`.

### Building a safe update object

The controller or service should validate the fields. The repository should receive only allowed fields. If the repository receives individual optional values, it can construct the object explicitly:

```ts
const updateData: Partial<typeof addresses.$inferInsert> = {
  updatedAt: new Date(),
};

if (recipientName !== undefined) updateData.recipientName = recipientName;
if (phone !== undefined) updateData.phone = phone;
if (addressLine1 !== undefined) updateData.addressLine1 = addressLine1;
if (addressLine2 !== undefined) updateData.addressLine2 = addressLine2;
if (city !== undefined) updateData.city = city;
if (postalCode !== undefined) updateData.postalCode = postalCode;
if (country !== undefined) updateData.country = country;
if (isDefault !== undefined) updateData.isDefault = isDefault;
```

An update object is easier to extend and much safer than a long list of optional parameters.

## 6. Transactions in Drizzle

A transaction groups multiple database statements into one atomic operation.

Without a transaction:

```text
unset old default succeeds
set new default fails
result: user has no default address
```

With a transaction:

```text
begin
unset old default
set new default
commit
```

If a statement throws, Drizzle rolls back the earlier statements.

### Basic syntax

```ts
return db.transaction(async (tx) => {
  const firstResult = await tx.select().from(addresses);

  await tx.update(addresses).set({ ... });

  const secondResult = await tx.select().from(addresses);

  return {
    firstResult,
    secondResult,
  };
});
```

Inside the callback, use `tx` for every query that belongs to the transaction. Do not use `db` for one query and `tx` for another.

The value returned from the callback becomes the value returned by `db.transaction`.

### Returning several queries separately

Each query returns its own value. You can return an object:

```ts
return db.transaction(async (tx) => {
  const [user] = await tx
    .select()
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
```

The caller receives:

```ts
const result = await repository.someOperation();

result.user;
result.userAddresses;
```

For a query expected to return one row, Drizzle returns an array, so use:

```ts
const [row] = await query;
```

For a query expected to return many rows, keep the array:

```ts
const rows = await query;
```

### Transaction rollback

Throwing an error causes rollback:

```ts
return db.transaction(async (tx) => {
  await tx.update(addresses).set({ isDefault: false });

  if (someConditionIsInvalid) {
    throw new Error("Cannot complete address update");
  }

  return tx.update(addresses).set({ isDefault: true }).returning();
});
```

Do not catch an error inside the transaction and then silently return success. If you catch it, rethrow it or return a deliberate failure result after ensuring the transaction is not committed incorrectly.

### When to use a transaction

Use one when:

- multiple writes must succeed or fail together;
- a read determines a following write and the relationship must remain consistent;
- money, inventory, permissions, or ownership are involved;
- a business invariant spans multiple rows or tables.

Do not use one automatically for every single independent SELECT. A single SQL statement is already atomic.

### Address default example

For `isDefault: true`:

1. Find the target address using both `addressId` and `userId`.
2. If it does not exist, return `null` without changing anything.
3. Unset the user’s current default address.
4. Update the target address with `isDefault: true`.
5. Return the updated row.

For `isDefault: false` or an omitted `isDefault`, a normal update is enough. Do not unset the existing default when `isDefault` was omitted.

## 7. Error handling

The repository should return data or throw database errors. It should not decide that an error is HTTP `400` or `500`.

The service/controller can map known outcomes:

```ts
const updated = await AddressService.updateAddress(...);

if (!updated) {
  return res.status(404).json({
    message: "Address not found",
  });
}

return res.status(200).json({ address: updated });
```

Known database conflicts, such as a unique constraint violation, may become `409 Conflict`. Unexpected errors should be logged server-side and returned as a generic `500` response.

Do not send raw database errors to clients because they can reveal schema details.

## 8. Testing checklist

For address creation:

- unauthenticated request returns `401`;
- missing required field returns `400`;
- valid request returns `201`;
- `userId` comes from the token, not the body;
- invalid user cannot create an address;
- second default address follows the chosen default policy.

For listing:

- unauthenticated request returns `401`;
- user receives only their own addresses;
- user with no addresses receives `200` and an empty array.

For updating:

- invalid address ID returns `400`;
- empty PATCH returns `400`;
- missing address returns `404`;
- another user’s address returns `404` or `403`, according to your API policy;
- one-field PATCH changes only that field;
- omitted fields remain unchanged;
- `isDefault: false` does not change another address;
- `isDefault: true` leaves exactly one default;
- a failed transaction leaves the previous default unchanged.

## 9. Production-readiness checklist

Before calling a feature complete, check:

- [ ] authenticated routes identify the user from trusted auth data;
- [ ] every user-owned query filters by both resource ID and user ID;
- [ ] request fields are allowlisted;
- [ ] required and optional fields are type-validated;
- [ ] PATCH distinguishes omitted values from false, zero, empty string, and null;
- [ ] status codes match the operation;
- [ ] missing rows are handled explicitly;
- [ ] business invariants are enforced in the database where possible;
- [ ] multi-step changes use transactions;
- [ ] every transaction query uses `tx`;
- [ ] transaction callbacks return the required result;
- [ ] errors are logged internally but not leaked to clients;
- [ ] tests cover success, authorization, validation, ownership, and failure paths;
- [ ] migrations exist and match the schema;
- [ ] TypeScript compiles without new errors;
- [ ] unused imports and dead code are removed.

## 10. A practical AI-assisted workflow

Using AI is compatible with professional development if you remain responsible for the result.

Before asking for help, write:

```text
Expected:
Actual:
What I checked:
My hypothesis:
```

Ask for a hint before asking for a complete implementation. After receiving help:

1. explain the solution in your own words;
2. inspect every line you keep;
3. run TypeScript and tests;
4. test at least one failure path;
5. add or update a test for the bug;
6. record the rule you learned.

The goal is not to never need help. The goal is to need less help for the same pattern the next time.

