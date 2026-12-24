import { render, screen } from '@testing-library/react-native';
import { PlaceholderScreen } from '@/components/PlaceholderScreen';

it('shows the screen title and its milestone', async () => {
  await render(<PlaceholderScreen title="Weight" milestone="M1" />);
  expect(screen.getByText('Weight')).toBeTruthy();
  expect(screen.getByText('Coming in M1')).toBeTruthy();
});
