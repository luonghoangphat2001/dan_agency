---
name: hpdevweb-router
description: HP Dev Web router for the local WordPress checkout in `hpdevdemo`. Use when the task mentions WordPress, `wp-admin`, `wp-content`, `hpthemes`, plugins, page templates, or Docker Compose startup.
license: proprietary
metadata:
  copyright: "© PrinPark. All rights reserved."
---

# HP Dev Web Router

Use this reference for the WordPress checkout that lives in `hpdevdemo` and serves the `hpthemes` theme.

## Interface

- Local site: `http://localhost:8080/hpdevdemo`
- Admin: `wp-admin`
- Theme: `wp-content/themes/hpthemes`
- Plugins: `wp-content/plugins`
- Config: `wp-config.php`, `docker/wp-config.php`

## Workflow

1. Identify whether the task belongs to a page template, theme function, plugin hook, or WordPress config issue.
2. Open the matching file in `wp-content/themes/hpthemes` first for UI or template work.
3. Check plugins only when the theme delegates behavior or when the task mentions a plugin feature.
4. Verify in browser, WordPress admin, and local logs when needed.

## Source Map

- `functions.php` and `__autoload.php` hold theme bootstrap logic.
- `header.php`, `footer.php`, `page.php`, `single.php`, `archive.php`, `search.php`, `single-project.php`, and `taxonomy*.php` are the main template entry points.
- `searchform.php` and `style.css` cover common UI surfaces.
- `wp-content/plugins` contains ACF, CF7, duplicator, and other plugin integrations.

## Verification

- Confirm the page uses the intended template hierarchy.
- Confirm theme changes do not break shared layout or search forms.
- Confirm plugin-dependent behavior still loads after the change.
