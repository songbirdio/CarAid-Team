# CarAid Team Directory

The directory starts with a registration page. Team members create an account with an email and password, then add and manage their own profile. Signed-in members can view all team profiles. Only the owner of a profile or a CarAid admin can change or delete it; Supabase Row Level Security enforces this rule. After your account is promoted as admin, an **Admin dashboard** button appears at the top of the site with a searchable list of every profile and controls to edit or delete any member.

Profile details and photos are stored in the shared Supabase project. The browser config contains only the public project URL and publishable key. Never put a Supabase service-role key or an admin password in website code.

## One-time Supabase setup

1. In Supabase, open **Authentication → Sign In / Providers → Email**. Enable email signups and turn **Confirm email** off. This lets members register without receiving verification emails.
2. In **SQL Editor**, run the complete `schema.sql` file from this project.
3. Register your own account on the website. Then open `promote-admin.sql`, replace `YOUR_ADMIN_EMAIL` with the email used to register, and run that SQL in Supabase. This grants admin access to your account. Do not share the admin SQL with the placeholder replaced.
4. Share the site link. Team members choose **Register**, make an account, and add their profile. They sign in with the same email and password when they return.

## Password reset

On the sign-in tab, enter the account email and choose **Forgot your password?**. Supabase sends a recovery link to that email. For the GitHub Pages site, add `https://songbirdio.github.io/CarAid-Team/` under **Authentication → URL Configuration → Redirect URLs**. Open the recovery link on the site and set a new password there.

The admin grant is stored in the database, not in the public website. There is no safe secret code that can be typed into a public page to become admin: any code in browser files would be visible to everyone.

## Run locally

Open a terminal in this folder and run:

```sh
python -m http.server 8000
```

Then visit `http://localhost:8000`.

## Publish with GitHub Pages

Upload the project files to the repository root, keeping the `assets/` folder in place. In GitHub, choose **Settings → Pages → Deploy from a branch → main → /(root)**. Once published, share the Pages URL with the team.

Profile contact details and photos can be viewed by signed-in team members. Only share information suitable for the team directory.
