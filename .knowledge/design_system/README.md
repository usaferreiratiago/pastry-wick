# Wick interface

Use the red [Wick MVP 1 Figma page](https://www.figma.com/design/Gvp4b24uKZJmzlEAXPPOSl/App?node-id=51-30541) and [screen map](../../specs/figma.md).

- Map brand red `#AC2024`, highlight yellow `#FFCF43` and background `#F9F8F5` to semantic Tailwind tokens in `src/styles.css`. Use dark text on yellow.
- Lead with the delivery location and next action on the cart. Review shows supply, package, quantity, urgency, note and destination. Tracking emphasizes the current stage and ETA.
- Show location, stage, urgency and wait time together in dispatch. Keep the selected request and its actions visible in narrow layouts.
- Use verbs such as “Claim request”, “Send to dispatch” and “Confirm receipt”. Convey status, urgency and errors in text. Format UTC timestamps for the operating time zone.
- Aim for 44 px touch targets, visible focus and a natural tab order. Associate messages with fields. Move focus to the next heading or first error and restore it after dialogs.
- Check all supported languages, long labels and enlarged text. Keep prototype shortcuts out of authenticated sessions.
