import { NAME_LENGTH } from '../../match/names';
import styles from './friends.module.css';

interface NameFieldProps {
  name: string;
  onChange: (name: string) => void;
}

export function NameField({ name, onChange }: NameFieldProps) {
  return (
    <label className={styles.name}>
      Your name
      <input
        type="text"
        dir="auto"
        autoComplete="nickname"
        placeholder={`Up to ${String(NAME_LENGTH)} characters`}
        value={name}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      />
    </label>
  );
}
