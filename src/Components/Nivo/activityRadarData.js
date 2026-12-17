const numberFormat = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1 });
export const formatNumber = (value) => numberFormat.format(value);

function percentage(value, maximum) {
    return value == null || maximum == null || maximum === 0 ? null : value / maximum * 100;
}

export function getActivityDimensions({ activity, maxima }) {
    const resolvedBookings = activity.completedBookings + activity.cancelledBookings;
    const reviews = activity.reviewsGiven + activity.reviewsReceived;
    return [
        {
            label: 'Ride participation', short: 'Rides',
            value: `${formatNumber(activity.completedRides)} completed rides`,
            score: percentage(activity.completedRides, maxima.completedRides),
        },
        {
            label: 'Routes created', short: 'Routes',
            value: `${formatNumber(activity.routesPublished)} routes published`,
            score: percentage(activity.routesPublished, maxima.routesPublished),
        },
        {
            label: 'Booking activity', short: 'Bookings',
            value: `${formatNumber(activity.bookingsMade)} bookings made`,
            score: percentage(activity.bookingsMade, maxima.bookingsMade),
        },
        {
            label: 'Distance travelled', short: 'Distance',
            value: activity.distanceKm == null
                ? `Unavailable: ${formatNumber(activity.routesMissingDistance)} completed ${activity.routesMissingDistance === 1 ? 'route' : 'routes'} missing distance`
                : `${formatNumber(activity.distanceKm)} km`,
            score: percentage(activity.distanceKm, maxima.distanceKm),
        },
        {
            label: 'Community engagement', short: 'Reviews',
            value: `${formatNumber(activity.reviewsGiven)} given, ${formatNumber(activity.reviewsReceived)} received`,
            score: percentage(reviews, maxima.communityEngagement),
        },
        {
            label: 'Reliability', short: 'Reliability',
            value: `${formatNumber(activity.completedBookings)} completed, ${formatNumber(activity.cancelledBookings)} cancelled`,
            score: resolvedBookings === 0 ? null : activity.completedBookings / resolvedBookings * 100,
        },
    ];
}
