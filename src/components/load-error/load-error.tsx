type LoadErrorProps = {
  message: string;
  onRetry: () => void;
};

function LoadError({ message, onRetry }: LoadErrorProps): JSX.Element {
  return (
    <div>
      <p role="alert">{message}</p>
      <button type="button" className="button form__submit" onClick={onRetry}>Повторить</button>
    </div>
  );
}

export default LoadError;
