# Things only you can do

1. **Plug in the Mac.** The speed test only counts when it is plugged in.
2. **Cloudflare** (the free shelf the game sits on).
   1. Sign up at https://dash.cloudflare.com/sign-up and click the link in the email.
   2. Open https://dash.cloudflare.com/?to=/:account/workers-and-pages
   3. Click **Create application**, then **GitHub**. Allow only **TOW-MASTERS** and pick it.
   4. Name: `tow-masters`. Build command: `npm run build`. Deploy command: `npx wrangler deploy`.
   5. Click **Save and Deploy**. If it asks for a card, stop.
3. **Safari testing** (lets the test robot use Safari).
   1. Safari > Settings > Advanced > tick **Show features for web developers**.
   2. Develop > **Allow Remote Automation** (it may be inside Developer Settings).
   3. In the terminal: `safaridriver --enable`
4. **Tell Claude your Tripo credit number** (shown at https://studio.tripo3d.ai).
