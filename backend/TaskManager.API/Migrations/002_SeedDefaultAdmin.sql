insert into app.users (id, name, email, password_hash, password_salt, is_admin, is_active, created_at)
values (
    gen_random_uuid(),
    'Super Admin',
    'admin@tasktracker.com',
    'rgRCcJg3+P06EZ3bIztZUJ/93nweS/eh3C0y3nv6PC4HnG5/J3e/RvUMAw9Sv9mn3MQsFD7yInM3zRO0k+SQzQ==',
    'wuzoHsbXmUUgJis9B2dbjL2ZTKS6dtjeWnRW2HUtf5/BbbzEJgaQqNwbYkw+xVgALKasZx7sxgWCNb0Wxmq1Pa3ViyI2QQi8RmOY9DiOnhYHFdWMf+Jzs6m1EXw2KZDhx7TITF6hUVCuUUb3Ffv9z8PGCYqAHfMNs7LK2nzGyRc=',
    true,
    true,
    now()
)
on conflict (email) do nothing;
