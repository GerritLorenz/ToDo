# Little Nudge

Little Nudge is an offline todo list that can suggest an active todo on demand or automatically after a random interval.

## Run it

Open `index.html` in a current desktop or mobile browser. The app does not need a server or an internet connection. Todos and the minute range are saved in that browser's local storage.

The timer starts with a random interval from 15 to 45 minutes. Set a new minimum and maximum (whole minutes, minimum 1) and choose **Save range** to restart it. Completed todos stay on the list but are not suggested.

Choose **Enable notifications** to opt in to browser permission. Notifications are sent only when a timed suggestion arrives while the page is in the background. The tab shows a red unread dot and the timer pauses until you return to the page; then it starts a fresh random interval. Notifications work only while the page is open.

Your data is local to the browser and device. Clearing that browser's site data will remove the saved list.
