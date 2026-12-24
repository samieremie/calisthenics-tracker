import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SetEntry } from '@/features/workout/SetEntry';

const blank = { amount: '', load: '', assist: '', isWarmup: false };
const baseProps = {
  tracking: 'reps' as const,
  supportsLoad: true,
  unit: 'kg' as const,
  initial: blank,
  submitLabel: 'Log set',
  onSubmit: jest.fn(),
};

beforeEach(() => jest.clearAllMocks());

describe('SetEntry', () => {
  it('logs prefilled values with one tap', async () => {
    await render(<SetEntry {...baseProps} initial={{ ...blank, amount: '11' }} />);
    await fireEvent.press(screen.getByTestId('set-submit'));
    expect(baseProps.onSubmit).toHaveBeenCalledWith({
      reps: 11,
      durationS: null,
      loadKg: null,
      assistLabel: null,
      isWarmup: false,
    });
  });

  it('shows an error and logs nothing when the amount is missing', async () => {
    await render(<SetEntry {...baseProps} />);
    await fireEvent.press(screen.getByTestId('set-submit'));
    expect(baseProps.onSubmit).not.toHaveBeenCalled();
    expect(screen.getByTestId('set-error')).toBeTruthy();
  });

  it('steps reps by 1 and holds by 5', async () => {
    const { rerender } = await render(<SetEntry {...baseProps} />);
    await fireEvent.press(screen.getByTestId('amount-increase'));
    expect(screen.getByTestId('amount-input').props.value).toBe('1');
    await rerender(<SetEntry {...baseProps} key="hold" tracking="hold" />);
    await fireEvent.press(screen.getByTestId('amount-increase'));
    expect(screen.getByTestId('amount-input').props.value).toBe('5');
  });

  it('hides weight and assistance until asked for', async () => {
    await render(<SetEntry {...baseProps} />);
    expect(screen.queryByTestId('load-input')).toBeNull();
    await fireEvent.press(screen.getByTestId('show-options'));
    expect(screen.getByTestId('load-input')).toBeTruthy();
    expect(screen.getByTestId('assist-input')).toBeTruthy();
  });

  it('opens the options when the starting values use them', async () => {
    await render(<SetEntry {...baseProps} initial={{ ...blank, amount: '8', load: '5.0' }} />);
    expect(screen.getByTestId('load-input').props.value).toBe('5.0');
  });

  it('only offers added weight on exercises that support it', async () => {
    await render(<SetEntry {...baseProps} supportsLoad={false} />);
    await fireEvent.press(screen.getByTestId('show-options'));
    expect(screen.queryByTestId('load-input')).toBeNull();
    expect(screen.getByTestId('assist-input')).toBeTruthy();
  });

  it('logs weight, assistance and warm-up together', async () => {
    await render(<SetEntry {...baseProps} initial={{ ...blank, amount: '8' }} />);
    await fireEvent.press(screen.getByTestId('show-options'));
    await fireEvent.changeText(screen.getByTestId('load-input'), '2,5');
    await fireEvent.changeText(screen.getByTestId('assist-input'), 'red band');
    await fireEvent.press(screen.getByTestId('warmup-toggle'));
    await fireEvent.press(screen.getByTestId('set-submit'));
    expect(baseProps.onSubmit).toHaveBeenCalledWith({
      reps: 8,
      durationS: null,
      loadKg: 2.5,
      assistLabel: 'red band',
      isWarmup: true,
    });
  });

  describe('hold stopwatch', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it('fills in the seconds held, even if timers were paused while locked', async () => {
      await render(<SetEntry {...baseProps} tracking="hold" />);
      await fireEvent.press(screen.getByTestId('hold-stopwatch'));
      await act(async () => {
        jest.setSystemTime(Date.now() + 42_000);
      });
      await fireEvent.press(screen.getByTestId('hold-stopwatch'));
      expect(screen.getByTestId('amount-input').props.value).toBe('42');
    });

    it('does not appear for reps', async () => {
      await render(<SetEntry {...baseProps} />);
      expect(screen.queryByTestId('hold-stopwatch')).toBeNull();
    });
  });

  it('offers cancel and delete when editing', async () => {
    const onCancel = jest.fn();
    const onDelete = jest.fn();
    await render(<SetEntry {...baseProps} onCancel={onCancel} onDelete={onDelete} />);
    await fireEvent.press(screen.getByTestId('set-cancel'));
    await fireEvent.press(screen.getByTestId('set-delete'));
    expect(onCancel).toHaveBeenCalled();
    expect(onDelete).toHaveBeenCalled();
  });
});
