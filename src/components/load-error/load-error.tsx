type LoadErrorProps = {
  message: string;
  onRetry: () => void;
};

function LoadError({ message, onRetry: handleRetryButtonClick }: LoadErrorProps): JSX.Element {
  return (
    <div>
      <p role="alert">{message}</p>
      <button type="button" className="button form__submit" onClick={handleRetryButtonClick}>Повторить</button>
    </div>
  );
}

export default LoadError;
