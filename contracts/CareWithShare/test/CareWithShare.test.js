const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture, time } = require("@nomicfoundation/hardhat-network-helpers");
const { anyValue } = require("@nomicfoundation/hardhat-chai-matchers/withArgs");

describe("CareWithShare", function () {
  async function deployFixture() {
    const [creator, contributor1, contributor2, beneficiary] =
      await ethers.getSigners();

    const Factory = await ethers.getContractFactory("CareWithShare");
    const factory = await Factory.deploy();

    const goal = ethers.parseEther("10");
    const duration = 7 * 24 * 60 * 60;

    await factory.createCampaign(
      "Clean Water Initiative",
      "Provide clean water to rural communities.",
      goal,
      duration,
      beneficiary.address
    );

    const campaigns = await factory.getCampaigns();
    const campaign = await ethers.getContractAt("Campaign", campaigns[0]);

    return {
      factory,
      campaign,
      creator,
      contributor1,
      contributor2,
      beneficiary,
      goal,
      duration,
    };
  }

  describe("factory", function () {
    it("creates a campaign and records it", async function () {
      const { factory, creator } = await loadFixture(deployFixture);
      expect(await factory.campaignCount()).to.equal(1);
      const list = await factory.getCampaigns();
      expect(list.length).to.equal(1);
      const info = await factory.campaignInfo(list[0]);
      expect(info.creator).to.equal(creator.address);
      const byCreator = await factory.getCampaignsByCreator(creator.address);
      expect(byCreator.length).to.equal(1);
    });

    it("emits CampaignCreated", async function () {
      const [creator, , , beneficiary] = await ethers.getSigners();
      const Factory = await ethers.getContractFactory("CareWithShare");
      const factory = await Factory.deploy();
      const goal = ethers.parseEther("5");
      const duration = 3600;
      await expect(
        factory.createCampaign("T", "D", goal, duration, beneficiary.address)
      )
        .to.emit(factory, "CampaignCreated")
        .withArgs(anyValue, creator.address, "T", goal, anyValue);
    });

    it("reverts when goal is zero", async function () {
      const { factory } = await loadFixture(deployFixture);
      await expect(
        factory.createCampaign("T", "D", 0, 3600, ethers.ZeroAddress)
      ).to.be.revertedWith("CareWithShare: goal is 0");
    });

    it("reverts when duration is zero", async function () {
      const { factory } = await loadFixture(deployFixture);
      await expect(
        factory.createCampaign("T", "D", 1, 0, ethers.ZeroAddress)
      ).to.be.revertedWith("CareWithShare: duration is 0");
    });
  });

  describe("campaign", function () {
    it("initializes fields correctly", async function () {
      const { campaign, creator, beneficiary, goal } = await loadFixture(
        deployFixture
      );
      expect(await campaign.title()).to.equal("Clean Water Initiative");
      expect(await campaign.creator()).to.equal(creator.address);
      expect(await campaign.beneficiary()).to.equal(beneficiary.address);
      expect(await campaign.goal()).to.equal(goal);
      const now = await time.latest();
      expect(await campaign.deadline()).to.be.greaterThan(now);
    });

    it("accepts contributions and tracks contributors", async function () {
      const { campaign, contributor1 } = await loadFixture(deployFixture);
      const amount = ethers.parseEther("2");
      await expect(campaign.connect(contributor1).contribute({ value: amount }))
        .to.emit(campaign, "Contributed")
        .withArgs(contributor1.address, amount);
      expect(await campaign.totalRaised()).to.equal(amount);
      expect(await campaign.contributions(contributor1.address)).to.equal(amount);
      const contributors = await campaign.getContributors();
      expect(contributors).to.include(contributor1.address);
    });

    it("rejects zero contribution", async function () {
      const { campaign, contributor1 } = await loadFixture(deployFixture);
      await expect(
        campaign.connect(contributor1).contribute({ value: 0 })
      ).to.be.revertedWith("Campaign: zero value");
    });

    it("rejects withdrawal before goal is met", async function () {
      const { campaign, creator, contributor1 } = await loadFixture(deployFixture);
      await campaign
        .connect(contributor1)
        .contribute({ value: ethers.parseEther("3") });
      await expect(campaign.connect(creator).withdraw()).to.be.revertedWith(
        "Campaign: goal not met"
      );
    });

    it("allows creator to withdraw once goal is met", async function () {
      const { campaign, creator, contributor1, contributor2, beneficiary } =
        await loadFixture(deployFixture);
      await campaign
        .connect(contributor1)
        .contribute({ value: ethers.parseEther("6") });
      await campaign
        .connect(contributor2)
        .contribute({ value: ethers.parseEther("5") });

      const before = await ethers.provider.getBalance(beneficiary.address);
      await expect(campaign.connect(creator).withdraw())
        .to.emit(campaign, "Withdrawn")
        .withArgs(beneficiary.address, ethers.parseEther("11"));
      const after = await ethers.provider.getBalance(beneficiary.address);
      expect(after - before).to.equal(ethers.parseEther("11"));
      expect(await campaign.totalWithdrawn()).to.equal(ethers.parseEther("11"));
      await expect(campaign.connect(creator).withdraw()).to.be.revertedWith(
        "Campaign: nothing to withdraw"
      );
    });

    it("only creator can withdraw", async function () {
      const { campaign, contributor1, contributor2 } = await loadFixture(
        deployFixture
      );
      await campaign
        .connect(contributor1)
        .contribute({ value: ethers.parseEther("10") });
      await expect(campaign.connect(contributor2).withdraw()).to.be.revertedWith(
        "Campaign: not creator"
      );
    });

    it("rejects contributions after goal is met", async function () {
      const { campaign, contributor1 } = await loadFixture(deployFixture);
      await campaign
        .connect(contributor1)
        .contribute({ value: ethers.parseEther("10") });
      await expect(
        campaign.connect(contributor1).contribute({ value: ethers.parseEther("1") })
      ).to.be.revertedWith("Campaign: not active");
    });

    it("allows refund after deadline when goal not met", async function () {
      const { campaign, contributor1, duration } = await loadFixture(deployFixture);
      const amount = ethers.parseEther("1");
      await campaign.connect(contributor1).contribute({ value: amount });

      await time.increase(duration + 1);

      const before = await ethers.provider.getBalance(contributor1.address);
      const tx = await campaign.connect(contributor1).refund();
      const receipt = await tx.wait();
      const fee = receipt.gasUsed * receipt.gasPrice;
      const after = await ethers.provider.getBalance(contributor1.address);
      expect(after + fee - before).to.equal(amount);
      expect(await campaign.contributions(contributor1.address)).to.equal(0);
    });

    it("rejects refund while campaign is active", async function () {
      const { campaign, contributor1 } = await loadFixture(deployFixture);
      await campaign
        .connect(contributor1)
        .contribute({ value: ethers.parseEther("1") });
      await expect(campaign.connect(contributor1).refund()).to.be.revertedWith(
        "Campaign: refund unavailable"
      );
    });

    it("rejects refund when goal is met", async function () {
      const { campaign, contributor1 } = await loadFixture(deployFixture);
      await campaign
        .connect(contributor1)
        .contribute({ value: ethers.parseEther("10") });
      await expect(campaign.connect(contributor1).refund()).to.be.revertedWith(
        "Campaign: refund unavailable"
      );
    });

    it("cancel unlocks refunds", async function () {
      const { campaign, creator, contributor1 } = await loadFixture(deployFixture);
      const amount = ethers.parseEther("2");
      await campaign.connect(contributor1).contribute({ value: amount });

      await expect(campaign.connect(contributor1).cancel()).to.be.revertedWith(
        "Campaign: not creator"
      );
      await expect(campaign.connect(creator).cancel())
        .to.emit(campaign, "Cancelled")
        .withArgs(creator.address);

      const before = await ethers.provider.getBalance(contributor1.address);
      const tx = await campaign.connect(contributor1).refund();
      const receipt = await tx.wait();
      const fee = receipt.gasUsed * receipt.gasPrice;
      const after = await ethers.provider.getBalance(contributor1.address);
      expect(after + fee - before).to.equal(amount);
    });
  });
});
