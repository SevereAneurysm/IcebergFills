# IcebergFills

Community-filled iceberg charts for Reddit.

Someone picks a topic ("Formula 1") and names the layers of an iceberg, from the stuff everyone knows down to the deepest, most obscure lore. The app then asks the community about one layer at a time, in its own post:

> What in Formula 1 would belong in The Tip of the Iceberg?

People answer by commenting. When the layer's timer runs out, the most upvoted comments are locked into the chart and the next layer gets its own post. When every layer is filled, the app posts the finished iceberg.

## How it works

1. **Start an iceberg.** Tap **Create an iceberg** on the welcome post, the **New** button on any iceberg post, or choose **Create an iceberg** from the subreddit or post "…" menu.
2. **Set it up.** Give it a topic, choose how many layers it has (3 to 8), name each layer (sensible names are filled in for you) and choose how many answers each layer holds (1 to 8). Then pick how long each layer stays open (1 hour to 3 days; 1 day by default).
3. **Post it.** The first layer's post goes up straight away. It shows the whole iceberg with that layer highlighted.
4. **Answer in the comments.** Reply to the post with a top-level comment. While the layer is open, the comments currently in the lead appear on the chart with a dashed outline and their score, so everyone can see what's winning.
5. **Lock in.** When time runs out, the top comments become that layer's answers. Duplicates of answers already on the chart are skipped, and a comment needs at least one point to count. The next layer's post then goes up automatically.
6. **Finish.** After the last layer, the app posts the finished iceberg.

## Reading the chart

- Answers are shortened to fit. **Tap any answer** to read the full comment, see who wrote it and its score, and open the original comment.
- Solid answers are locked in. Dashed answers are leading right now but can still change.
- **Full view** opens a larger version of the chart with every answer visible.
- On older layer posts, a link takes you to the layer that is filling now. Every post updates as the iceberg fills.

## For the person who started the iceberg (and moderators)

Open **Full view** (shown as **Manage** for you) to find these controls:

- **Lock in now:** close the current layer early and move on to the next one.
- **Add 12 hours:** give the current layer more time (up to 3 days from now).
- **Swap or remove answers:** tap any locked-in answer and choose **Replace** or **Remove**, or tap an empty slot to fill it. Replacements must be real top-level comments on that layer's post, so the chart always reflects what people actually said.

## For moderators

- Installing the app creates a welcome post. You can make another from the subreddit menu with **Post the IcebergFills welcome screen**, then pin it.
- **Settings:** turn on **Only moderators can start icebergs** if you'd rather start every iceberg yourselves. Members can still comment answers.
- Members can start one iceberg every 30 minutes. Moderators have no limit.
- Posts are made by the app account and credit the person who started the iceberg.
- Removing a comment takes it off the chart. Removing the post for the layer that is currently filling stops that iceberg.

## Your data

- The app stores each iceberg's settings and a copy of the comments that made it onto the chart, so the chart can be drawn quickly.
- If a comment is edited, the chart updates. If it is deleted or removed, it is taken off the chart.
- Usernames of answer authors are not stored. They are looked up live when you open an answer.
- The app does not link to or send data to anything outside Reddit.

## Problems or ideas

Message the moderators of r/IcebergFills, or reply on any IcebergFills post.

---

## For developers

Built with Devvit Web: React and Tailwind in `src/client`, a Hono server in `src/server`, shared types and rules in `src/shared`.

- `npm run dev` – playtest on your test subreddit
- `npm run build` – build client and server
- `npm run deploy` – type-check, lint and upload a new version
- `npm run launch` – deploy and submit for review
