import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn, waitFor } from 'storybook/test';
import { APPS, type AppCard } from '@/lib/apps';
import WinterCard from './WinterCard';

// A card's footage is a playing video, which changes every frame. The
// snapshotted stories use apps from the data with their footage dropped, so
// they look the same on every run; `WithFootage` shows the real thing.
const plain = (app: AppCard): AppCard => ({ ...app, reel: undefined, live: undefined });
const game = APPS.find((a) => a.game)!;
const notGame = APPS.find((a) => !a.game && a.reel)!;

/** A small still page that stands in for the live app, so these stories don't load a real site. */
const standIn = `data:text/html,${encodeURIComponent('<title>App</title><body style="margin:0;display:grid;place-items:center;height:100vh;background:#1b1530;color:#fff;font:600 28px sans-serif">The live app runs here')}`;

/**
 * The folded paper card that comes out of a building in the winter village:
 * the app's footage pinned up like a photo, what it is, and a PLAY or LAUNCH
 * button. Most apps also have a TRY IT HERE button, which runs the live app on
 * a sheet over the card. The log cabin holds Brian's bio instead. In the village it shoots
 * out of the building's roof and lands beside it; here, with no village (just
 * the colour of its desk), it rises from below. It closes on Close, Escape, or
 * a click outside the card, and folds back up on the way out.
 */
const meta = {
  component: WinterCard,
  tags: ['ai-generated'],
  parameters: { layout: 'fullscreen' },
  args: { target: plain(game), onClose: fn() },
  decorators: [
    (Story) => (
      <div className="wv" style={{ position: 'relative', minHeight: 760 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof WinterCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A game's card, without footage: the button says PLAY. */
export const Game: Story = {
  args: { target: plain(game) },
  play: async ({ canvas }) => {
    await waitFor(() => expect(canvas.getByRole('dialog', { name: game.name })).toBeVisible());
    const play = canvas.getByRole('link', { name: new RegExp(`^play ${game.name}`, 'i') });
    await expect(play).toHaveAttribute('href', game.link);
    await expect(play).toHaveAttribute('target', '_blank');
    await expect(canvas.getByRole('button', { name: /close/i })).toHaveFocus();
  },
};

/** Any other app's card, without footage: the button says LAUNCH, and its numbers (if it has any) show as chips. */
export const App: Story = {
  args: { target: plain(notGame) },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('link', { name: new RegExp(`^launch ${notGame.name}`, 'i') })).toHaveAttribute('href', notGame.link);
    if (notGame.facts?.length) await waitFor(() => expect(canvas.getByRole('list', { name: /by the numbers/i })).toBeVisible());
  },
};

/** With the app's real walkthrough pinned up as a photo. The video plays, so it isn't snapshotted. */
export const WithFootage: Story = {
  args: { target: notGame },
  parameters: { chromatic: { disableSnapshot: true } },
  play: async ({ canvasElement }) => {
    const video = canvasElement.querySelector('video')!;
    await expect(video).toHaveAttribute('src', notGame.reel!.video);
    await expect(video.muted).toBe(true);
  },
};

/** An app that can't run inside another page has no `tryUrl`, so its card only offers PLAY or LAUNCH. */
export const NoTryButton: Story = {
  args: { target: { ...plain(notGame), tryUrl: undefined } },
  parameters: { chromatic: { disableSnapshot: true } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('link', { name: /^launch/i })).toBeInTheDocument();
    await expect(canvas.queryByRole('button', { name: /^try/i })).toBeNull();
  },
};

/** TRY IT HERE runs the live app on a sheet over the card, under a bar with a way back, a link to the full site and Close. */
export const Trying: Story = {
  args: { target: { ...plain(notGame), tryUrl: standIn }, onTry: fn() },
  play: async ({ canvas, canvasElement, args, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: `Try ${notGame.name} here` }));
    const frame = canvas.getByTitle(`${notGame.name}, running live`);
    await expect(frame).toHaveAttribute('src', standIn);
    // The app gets nearly all of the window's height.
    await expect(frame.clientHeight).toBeGreaterThan(500);
    // Only the sheet can be reached: the card is still there, but hidden and switched off.
    await expect(canvas.getAllByRole('dialog', { name: notGame.name })).toHaveLength(1);
    await expect(canvasElement.querySelector('.wv-panel')).toHaveAttribute('inert');
    await expect(canvas.getByRole('link', { name: /open the full/i })).toHaveAttribute('href', notGame.link);
    await expect(args.onTry).toHaveBeenLastCalledWith(true);
    await expect(canvas.getByRole('button', { name: /back/i })).toHaveFocus();
    // The "Opening..." message goes once the app has loaded.
    await waitFor(() => expect(canvas.queryByRole('status')).toBeNull());
    // Tabbing on past the app comes back round to the bar instead of leaving the sheet.
    canvasElement.querySelector<HTMLElement>('.wv-sheet > span')!.focus();
    await waitFor(() => expect(canvas.getByRole('button', { name: /back/i })).toHaveFocus());
  },
};

/** A small phone. Storybook, the story tests and Chromatic each need telling. */
const phone = {
  globals: { viewport: { value: 'phone' } },
  parameters: {
    viewport: { options: { phone: { name: 'Phone', styles: { width: '360px', height: '760px' }, type: 'mobile' } } },
    chromatic: { modes: { phone: { viewport: { width: 360, height: 760 } } } },
  },
} satisfies Partial<Story>;

/** On a phone the two buttons share a row that stays at the bottom of the screen, and the address makes way for "new tab". */
export const OnAPhone: Story = {
  ...phone,
  args: { target: plain(notGame) },
  play: async ({ canvas }) => {
    const tryIt = canvas.getByRole('button', { name: `Try ${notGame.name} here` });
    const launch = canvas.getByRole('link', { name: /^launch/i });
    await expect(window.innerWidth).toBe(360);
    await expect(tryIt.offsetTop).toBe(launch.offsetTop);
    // Neither button's words are cut off.
    for (const b of [tryIt, launch]) await expect(b.scrollWidth).toBeLessThanOrEqual(b.clientWidth);
    // The buttons are the last thing on the card to appear, after more than the second `waitFor` allows by itself.
    await waitFor(() => expect(canvas.getByText(/^new tab/)).toBeVisible(), { timeout: 5000 });
  },
};

/** On a phone the app fills the screen under the bar, whose buttons are big enough for a thumb. */
export const TryingOnAPhone: Story = {
  ...phone,
  args: { target: { ...plain(notGame), tryUrl: standIn }, onTry: fn() },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: /^try/i }));
    const frame = canvas.getByTitle(/running live/i);
    await expect(frame.clientWidth).toBe(360);
    await expect(frame.clientHeight).toBeGreaterThan(690);
    const bar = canvasElement.querySelector<HTMLElement>('.wv-sheet-bar')!;
    await expect(bar.scrollWidth).toBeLessThanOrEqual(bar.clientWidth);
    for (const b of bar.querySelectorAll<HTMLElement>('.wv-sheet-btn')) await expect(b.offsetHeight).toBeGreaterThanOrEqual(44);
    await waitFor(() => expect(canvas.queryByRole('status')).toBeNull());
  },
};

/** Back and Escape both go from the app to its card. A click beside the sheet does nothing. Closing from the app closes the card too. */
export const LeavingTheApp: Story = {
  args: { target: { ...plain(notGame), tryUrl: standIn }, onTry: fn() },
  parameters: { chromatic: { disableSnapshot: true } },
  play: async ({ canvas, canvasElement, args, userEvent }) => {
    const tryIt = () => canvas.getByRole('button', { name: /^try/i });
    await userEvent.click(tryIt());
    await userEvent.click(canvasElement.querySelector('.wv-app')!);
    await expect(canvas.getByTitle(/running live/i)).toBeInTheDocument();
    await expect(args.onClose).not.toHaveBeenCalled();

    await userEvent.click(canvas.getByRole('button', { name: /back/i }));
    await expect(canvas.queryByTitle(/running live/i)).toBeNull();
    await expect(args.onTry).toHaveBeenLastCalledWith(false);
    await waitFor(() => expect(tryIt()).toHaveFocus());

    await userEvent.click(tryIt());
    await userEvent.keyboard('{Escape}');
    await expect(canvas.queryByTitle(/running live/i)).toBeNull();
    await expect(args.onClose).not.toHaveBeenCalled();

    await userEvent.click(tryIt());
    await userEvent.click(canvas.getByRole('button', { name: /close/i }));
    await expect(args.onClose).toHaveBeenCalledTimes(1);
  },
};

/** The log cabin: Brian's bio and a GitHub link. */
export const About: Story = {
  args: { target: 'about' },
  play: async ({ canvas }) => {
    await waitFor(() => expect(canvas.getByRole('dialog', { name: /hi, i'm brian/i })).toBeVisible());
    await expect(canvas.getByRole('link', { name: /brian on github/i })).toHaveAttribute('href', 'https://github.com/byebrianwong');
  },
};

/** Close, Escape and a click outside the card all close it. Looks like `About`, so it isn't snapshotted. */
export const Closing: Story = {
  args: { target: 'about' },
  parameters: { chromatic: { disableSnapshot: true } },
  play: async ({ canvas, canvasElement, args, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: /close/i }));
    await expect(args.onClose).toHaveBeenCalledTimes(1);
    await userEvent.keyboard('{Escape}');
    await expect(args.onClose).toHaveBeenCalledTimes(2);
    await userEvent.click(canvasElement.querySelector('.wv-panel')!);
    await expect(args.onClose).toHaveBeenCalledTimes(3);
  },
};

/** On its way out, the card can't be used, and it says when it's gone. It ends up off the screen, so it isn't snapshotted. */
export const Leaving: Story = {
  args: { target: 'about', leaving: true, onGone: fn() },
  parameters: { chromatic: { disableSnapshot: true } },
  play: async ({ canvasElement, args }) => {
    await expect(canvasElement.querySelector('.wv-panel')).toHaveAttribute('inert');
    await waitFor(() => expect(args.onGone).toHaveBeenCalledTimes(1), { timeout: 3000 });
  },
};

/** With a village behind it, the card says how much of the window is left for the building, and points at it. */
export const FromABuilding: Story = {
  args: { target: plain(game), village: true, onPlace: fn(() => ({ x: 200, y: 200 })) },
  play: async ({ canvas, canvasElement, args }) => {
    await waitFor(() => expect(canvas.getByRole('dialog', { name: game.name })).toBeVisible());
    const [free] = (args.onPlace as ReturnType<typeof fn>).mock.calls[0] as [{ w: number; h: number }];
    await expect(free.w).toBeGreaterThan(0);
    await expect(free.h).toBeGreaterThan(0);
    await expect(canvasElement.querySelector('.wv-slot')).toHaveAttribute('data-roof');
  },
};
