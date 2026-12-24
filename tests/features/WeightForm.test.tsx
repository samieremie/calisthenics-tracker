import { fireEvent, render, screen } from '@testing-library/react-native';
import { WeightForm } from '@/features/weight/WeightForm';

const baseProps = {
  date: '2026-12-24',
  today: '2026-12-24',
  unit: 'kg' as const,
  onDateChange: jest.fn(),
  onSave: jest.fn(),
  onDelete: jest.fn(),
};

beforeEach(() => jest.clearAllMocks());

describe('WeightForm', () => {
  it('saves a typed weight with a comma, converted to a number', async () => {
    await render(<WeightForm {...baseProps} />);
    await fireEvent.changeText(screen.getByTestId('weight-input'), '72,5');
    await fireEvent.press(screen.getByTestId('weight-save'));
    expect(baseProps.onSave).toHaveBeenCalledWith({ weightKg: 72.5, note: '' });
    expect(screen.getByTestId('weight-saved')).toBeTruthy();
  });

  it('shows an error and saves nothing when the input is invalid', async () => {
    await render(<WeightForm {...baseProps} />);
    await fireEvent.press(screen.getByTestId('weight-save'));
    expect(baseProps.onSave).not.toHaveBeenCalled();
    expect(screen.getByTestId('weight-error')).toBeTruthy();
  });

  it('stores pounds as kg', async () => {
    await render(<WeightForm {...baseProps} unit="lb" />);
    await fireEvent.changeText(screen.getByTestId('weight-input'), '160');
    await fireEvent.press(screen.getByTestId('weight-save'));
    expect(baseProps.onSave.mock.calls[0][0].weightKg).toBeCloseTo(72.5748, 3);
  });

  it('prefills an existing entry, and re-saving keeps its exact stored value', async () => {
    const weightKg = 72.5747792;
    await render(<WeightForm {...baseProps} existing={{ weightKg, note: 'fasted' }} />);
    expect(screen.getByTestId('weight-input').props.value).toBe('72.6');
    expect(screen.getByTestId('note-input').props.value).toBe('fasted');
    await fireEvent.press(screen.getByTestId('weight-save'));
    expect(baseProps.onSave).toHaveBeenCalledWith({ weightKg, note: 'fasted' });
  });

  it('updates the shown value when the unit changes, without saving', async () => {
    const existing = { weightKg: 72.5, note: null };
    const { rerender } = await render(<WeightForm {...baseProps} existing={existing} />);
    await rerender(<WeightForm {...baseProps} existing={existing} unit="lb" />);
    expect(screen.getByTestId('weight-input').props.value).toBe('159.8');
    expect(baseProps.onSave).not.toHaveBeenCalled();
  });

  it('blocks future dates, and allows earlier ones', async () => {
    await render(<WeightForm {...baseProps} />);
    await fireEvent.press(screen.getByTestId('date-next'));
    expect(baseProps.onDateChange).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('date-previous'));
    expect(baseProps.onDateChange).toHaveBeenCalledWith('2026-12-23');
  });

  it('only offers delete when the date has an entry', async () => {
    const { rerender } = await render(<WeightForm {...baseProps} />);
    expect(screen.queryByTestId('weight-delete')).toBeNull();
    await rerender(<WeightForm {...baseProps} existing={{ weightKg: 70, note: null }} />);
    await fireEvent.press(screen.getByTestId('weight-delete'));
    expect(baseProps.onDelete).toHaveBeenCalled();
  });
});
