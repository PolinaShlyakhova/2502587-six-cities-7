import { useMemo } from 'react';
import Review from '../review/review';
import type { ReviewData } from '../../types';

const REVIEWS_LIMIT = 10;

type ReviewsListProps = {
  reviews: ReviewData[];
};

function ReviewsList({ reviews }: ReviewsListProps): JSX.Element {
  const visibleReviews = useMemo(() => [...reviews]
    .sort((firstReview, secondReview) => Date.parse(secondReview.date) - Date.parse(firstReview.date))
    .slice(0, REVIEWS_LIMIT), [reviews]);

  return (
    <>
      <h2 className="reviews__title">
        Reviews &middot; <span className="reviews__amount">{reviews.length}</span>
      </h2>
      <ul className="reviews__list">
        {visibleReviews.map((review) => (
          <Review key={review.id} review={review} />
        ))}
      </ul>
    </>
  );
}

export default ReviewsList;
