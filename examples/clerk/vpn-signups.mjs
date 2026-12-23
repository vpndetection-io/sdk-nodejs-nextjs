import { createClerkClient } from '@clerk/backend';

const clerk = createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY });

const { data } = await clerk.users.searchUsers({
    limit: 500,
    createdAtAfter: Date.now() - 7 * 24 * 3600 * 1000,
    metadata: [{ scope: 'private', key: 'signup.through', match: 'equals', value: 'vpn' }],
});
const day = (ms) => (ms ? new Date(ms).toISOString().slice(0, 10) : 'never');
for (const user of data) {
    console.log(day(user.createdAt), day(user.lastActiveAt), user.id, user.primaryEmailAddress?.emailAddress);
}
