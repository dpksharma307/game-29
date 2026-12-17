import { useState } from 'react';
import styles from './Rules.module.css';

interface ConfirmProps {
  /** The button that asks first. */
  text: string;
  question: string;
  yes: string;
  no: string;
  onYes: () => void;
}

/** A button for something that cannot be undone. It does it only after a yes. */
export function Confirm({ text, question, yes, no, onYes }: ConfirmProps) {
  const [isAsking, setIsAsking] = useState(false);
  return (
    <div className={styles.leave}>
      {isAsking ? (
        <>
          <p>{question}</p>
          <button
            type="button"
            onClick={() => {
              setIsAsking(false);
              onYes();
            }}
          >
            {yes}
          </button>
          <button
            type="button"
            onClick={() => {
              setIsAsking(false);
            }}
          >
            {no}
          </button>
        </>
      ) : (
        <button
          type="button"
          onClick={() => {
            setIsAsking(true);
          }}
        >
          {text}
        </button>
      )}
    </div>
  );
}
