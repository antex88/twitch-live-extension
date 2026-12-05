// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { makeStream } from '../../../../tests/fixtures';
import { StreamCard } from './StreamCard';

describe('StreamCard', () => {
  it('megjeleníti a stream adatait és a csatornára mutat', () => {
    const stream = makeStream({ userName: 'PixelPilota', userLogin: 'pixelpilota', title: 'Ranked grind', gameName: 'League of Legends', viewerCount: 987 });
    const { container } = render(<StreamCard stream={stream} now={Date.parse(stream.startedAt) + 47 * 60_000} />);

    expect(screen.getByText('PixelPilota')).toBeInTheDocument();
    expect(screen.getByText('Ranked grind')).toBeInTheDocument();
    expect(screen.getByText('League of Legends')).toBeInTheDocument();
    expect(screen.getByText('LIVE')).toBeInTheDocument();
    expect(screen.getByText(/987 néző/)).toBeInTheDocument();
    expect(screen.getByText('47 p')).toBeInTheDocument();

    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', 'https://www.twitch.tv/pixelpilota');
    expect(link).toHaveAttribute('target', '_blank');

    const thumb = container.querySelector('.card__thumb img');
    expect(thumb?.getAttribute('src')).toMatch(/-352x198\.jpg\?t=\d+$/);
  });
});
