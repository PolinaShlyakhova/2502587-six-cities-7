import { useReducer, type ChangeEvent, Fragment, type FormEvent } from 'react';
import { useMountedRef } from '../../hooks/use-mounted-ref';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { postReview } from '../../store/slices/reviews-slice';
import { selectIsReviewPosting, selectIsReviewsLoading, selectReviewError } from '../../store/review-selectors';
import type { Rating } from '../../types';
import { RATING_OPTIONS } from '../../const';
import './review-form.css';

const ReviewLength = {
  Minimum: 50,
  Maximum: 300,
} as const;

type ReviewFormProps = {
  offerId: string;
};

type ReviewDraft = {
  rating: Rating | 0;
  review: string;
};

type ReviewDraftAction =
  | { type: 'ratingChanged'; rating: Rating }
  | { type: 'reviewChanged'; review: string }
  | { type: 'submitted' };

const INITIAL_DRAFT: ReviewDraft = { rating: 0, review: '' };

function reviewDraftReducer(draft: ReviewDraft, action: ReviewDraftAction): ReviewDraft {
  switch (action.type) {
    case 'ratingChanged':
      return { ...draft, rating: action.rating };
    case 'reviewChanged':
      return { ...draft, review: action.review };
    case 'submitted':
      return INITIAL_DRAFT;
  }
}

function ReviewForm({ offerId }: ReviewFormProps): JSX.Element {
  const mountedRef = useMountedRef();
  const dispatch = useAppDispatch();
  const isPosting = useAppSelector(selectIsReviewPosting);
  const isReviewsLoading = useAppSelector(selectIsReviewsLoading);
  const reviewError = useAppSelector(selectReviewError);

  const [{ rating, review }, dispatchDraft] = useReducer(reviewDraftReducer, INITIAL_DRAFT);

  const handleRatingChange = (evt: ChangeEvent<HTMLInputElement>) => {
    dispatchDraft({ type: 'ratingChanged', rating: Number(evt.target.value) as Rating });
  };

  const handleReviewChange = (evt: ChangeEvent<HTMLTextAreaElement>) => {
    dispatchDraft({ type: 'reviewChanged', review: evt.target.value });
  };

  const comment = review.trim();
  const commentLength = comment.length;
  const isValid = rating > 0 && commentLength >= ReviewLength.Minimum && commentLength <= ReviewLength.Maximum;
  const isSubmitDisabled = !isValid || isReviewsLoading;

  const handleReviewFormSubmit = (evt: FormEvent<HTMLFormElement>) => {
    evt.preventDefault();

    if (!isSubmitDisabled) {
      dispatch(postReview({ offerId, comment, rating }))
        .then((action) => {
          if (mountedRef.current && postReview.fulfilled.match(action)) {
            dispatchDraft({ type: 'submitted' });
          }
        });
    }
  };

  return (
    <form className="reviews__form form" onSubmit={handleReviewFormSubmit}>
      <label className="reviews__label form__label" htmlFor="review">
        Your review
      </label>

      <div className="reviews__rating-form form__rating">
        {RATING_OPTIONS.map(({ value, title }) => (
          <Fragment key={value}>
            <input
              className="form__rating-input visually-hidden"
              name="rating"
              value={value}
              id={`${value}-stars`}
              type="radio"
              checked={rating === value}
              disabled={isPosting}
              onChange={handleRatingChange}
            />
            <label
              htmlFor={`${value}-stars`}
              className="reviews__rating-label form__rating-label"
              title={title}
            >
              <svg className="form__star-image" width="37" height="33">
                <use href="#icon-star"></use>
              </svg>
            </label>
          </Fragment>
        ))}
      </div>

      <textarea
        className="reviews__textarea form__textarea"
        id="review"
        name="review"
        placeholder="Tell how was your stay, what you like and what can be improved"
        value={review}
        disabled={isPosting}
        onChange={handleReviewChange}
      >
      </textarea>

      <div className="reviews__button-wrapper">
        <p className="reviews__help">
          To submit review please make sure to set{' '}
          <span className="reviews__star">rating</span> and describe your stay
          with at least <b className="reviews__text-amount">{ReviewLength.Minimum} characters</b>.
        </p>

        {reviewError && (
          <p className="reviews__error" role="alert">
            {reviewError}
          </p>
        )}

        <button
          className="reviews__submit form__submit button"
          type="submit"
          disabled={isSubmitDisabled}
        >
          Submit
        </button>
      </div>
    </form>
  );
}

export default ReviewForm;
