# MongoDB Atlas setup

WellNest uses MongoDB Atlas for user accounts, sessions, PassBook bank statements, finance, tasks, and wardrobe metadata. Without `MONGODB_URI`, local development uses an in-memory store that resets when the server restarts. You can run the app before the database exists: it stays in setup mode and shows that nothing is connected.

## 1. Create an Atlas account

1. Go to https://www.mongodb.com/cloud/atlas and sign up.
2. Create an organization and a project (for example, `WellNest`).

## 2. Create a cluster

1. Choose **Create** (or **Build a Database**).
2. Select the free shared tier (M0) where it is offered. Pick a region close to you.
3. Give the cluster a name and create it. Provisioning takes a few minutes.

## 3. Create a database user

1. Open **Database Access** and choose **Add New Database User**.
2. Use password authentication. Generate a strong password and store it in a password manager.
3. Under built-in roles, grant **Read and write** on the `wellnest` database only.

## 4. Configure network access

1. Open **Network Access** and choose **Add IP Address**.
2. For local development, add your current IP address.
3. Vercel serverless functions use changing IP addresses. For a deployed app, you must allow access from anywhere (`0.0.0.0/0`) or use a networking feature your plan supports. Protect the database with strong credentials in that case.

## 5. Get the connection string

1. On the cluster card, choose **Connect**, then **Drivers**.
2. Select **Node.js** and copy the connection string. It looks like:

   ```text
   mongodb+srv://<username>:<password>@<cluster-host>/?retryWrites=true&w=majority&appName=<app-name>
   ```

3. Replace `<password>` with the database user's password. If the password contains characters such as `@`, `:`, `/`, `?` or `#`, URL-encode them first.

## 6. Add the connection string

Add the value to `.env.development.local`:

```env
MONGODB_URI=mongodb+srv://<username>:<encoded-password>@<cluster-host>/?retryWrites=true&w=majority
MONGODB_DB_NAME=wellnest
```

Do not wrap the value in quotes unless it contains spaces. Never commit this file.

## 7. Database name

`MONGODB_DB_NAME` selects the database inside the cluster. It defaults to `wellnest` and must contain only letters, numbers, hyphens or underscores. MongoDB creates the database the first time data is written to it.

## 8. Verify the connection

1. Restart the development server after changing environment variables.
2. Open the app. The **Database** row on the setup page should read **Connected** and name the database.

The check uses the same connection that later features will use, so this confirms the whole path.

## 9. PassBook account deletion

Deleting a PassBook account schedules its account record and statement entries for MongoDB TTL removal 14 days later. The account is hidden immediately and can be restored from **PassBook → Account Settings → Recently deleted** before the deadline. TTL cleanup is asynchronous, so permanent deletion may occur shortly after the deadline rather than at an exact time.

The application creates the required TTL indexes when an account is scheduled for deletion; no manual index setup is needed. Without `MONGODB_URI`, development uses an in-memory store and clears expired deletion data on the next PassBook request.

## 10. Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| **Unavailable** on the setup page, error name `MongoServerSelectionError` | IP address not in Network Access, or cluster still provisioning | Add your IP and wait for the cluster to show as active. |
| `Authentication failed` in the terminal | Wrong username or password, or password not URL-encoded | Reset the user's password in Database Access and update the encoded value. |
| `Invalid environment variables: MONGODB_URI` | The value does not start with `mongodb://` or `mongodb+srv://` | Copy the string from Atlas again. Check for stray quotes or spaces. |
| `querySrv ENOTFOUND` | DNS lookup for `mongodb+srv` failed | Check your network or DNS, or use the standard `mongodb://` string from Atlas. |
| Changes to `MONGODB_URI` have no effect | The dev server still has the old values | Stop and restart `npm run dev`. |

## Development and production

- Use a separate database user and, ideally, a separate cluster for development and production.
- Set production values in the Vercel project settings. Do not copy `.env.development.local` into production.
- Use a different `MONGODB_DB_NAME` at minimum if you share a cluster.
