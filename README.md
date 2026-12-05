[![Website][website-shield]][website-url]
[![Issues][issues-shield]][issues-url]
![Version](https://img.shields.io/github/package-json/v/dyls-03/tombstonemap-v2?style=for-the-badge)

<!-- TABLE OF CONTENTS -->
<details>
  <summary>Table of Contents</summary>
  <ol>
    <li>
      <a href="#about-the-project">About The Project</a>
      <ul>
        <li><a href="#built-with">Built With</a></li>
      </ul>
    </li>
    <li>
      <a href="#getting-started">Getting Started</a>
    </li>
  </ol>
</details>


<!-- ABOUT THE PROJECT -->
## About The Project

This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).


### Built With

* [![Next][Next.js]][Next-url]
* [![React][React.js]][React-url]
* [![TypeScript][TypeScript]][TypeScript-url]


<!-- GETTING STARTED -->
## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Spot data

Spot data is served from Supabase PostgreSQL. See [Supabase setup and deployment](docs/supabase.md) for environment variables, access rules and editing instructions.

## Accounts

See [account setup and launch](docs/accounts.md) and [database rollout and backups](docs/accounts-database.md) before enabling registration. The new migration must be applied separately; administrator and staging mock accounts are provisioned explicitly. Registration is disabled by default.




[Next.js]: https://img.shields.io/badge/next.js-000000?style=for-the-badge&logo=nextdotjs&logoColor=white
[Next-url]: https://nextjs.org/
[React.js]: https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB
[React-url]: https://reactjs.org/
[TypeScript]: https://img.shields.io/badge/typescript-000000?style=for-the-badge&logo=typescript&logoColor=yellow
[TypeScript-url]: https://www.typescriptlang.org/

[website-shield]: https://img.shields.io/website?url=https%3A%2F%2Ftombstonemap-v2.vercel.app%2F&style=for-the-badge
[website-url]: https://tombstonemap-v2.vercel.app/

[issues-shield]: https://img.shields.io/github/issues/dyls-03/tombstonemap-v2.svg?style=for-the-badge
[issues-url]: https://github.com/dyls-03/tombstonemap-v2/issues
