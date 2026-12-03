const calculateSessionAmount = (hrsPlayed, minsPlayed, rateInHrs, rateInMins, extraControllers, halfCostPerController, fullCostPerController) => {
    const totalAmount = (hrsPlayed * rateInHrs) + (minsPlayed * rateInMins);
    const extraControllerCost = extraControllers * ((halfCostPerController * minsPlayed) + (fullCostPerController * hrsPlayed));
    return totalAmount + extraControllerCost;
}

export default calculateSessionAmount;